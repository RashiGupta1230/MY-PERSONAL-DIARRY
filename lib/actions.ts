"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBlockRipple, searchJournal } from "@/lib/queries";
import type {
  BookChainStage,
  BlockContent,
  BlockLinkKind,
  BlockRelation,
  BookMeta,
  Entity,
  EntityType,
  MediaItem,
  OpenLibraryCandidate,
  PersonMeta,
  PersonStatusMarker,
  RippleGraphData,
  SearchResults,
  Sentiment,
} from "@/lib/types";
import { isValidDateString, slugify } from "@/lib/utils";

const STARTER_THEMES = ["Career", "Growth", "Goals", "Memories", "Ideas"];

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Unauthorized");
  }

  return { supabase, user };
}

export async function ensureStarterThemes() {
  const { supabase, user } = await requireUser();

  if (user.user_metadata?.starter_themes_seeded) {
    return;
  }

  const { data: existing, error: fetchError } = await supabase
    .from("entities")
    .select("slug")
    .eq("user_id", user.id)
    .eq("type", "theme");

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const existingSlugs = new Set((existing ?? []).map((e) => e.slug as string));

  if (existingSlugs.size === 0) {
    const rows = STARTER_THEMES.map((name) => ({
      user_id: user.id,
      type: "theme" as const,
      name,
      slug: slugify(name),
    }));

    const { error: insertError } = await supabase
      .from("entities")
      .upsert(rows, { onConflict: "user_id,type,slug", ignoreDuplicates: true });

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  await supabase.auth.updateUser({
    data: { starter_themes_seeded: true },
  });
}

export async function signInAction(formData: FormData): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Please enter both your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: error.message };
  }

  try {
    await ensureStarterThemes();
  } catch {
    // Migration may not be run yet; don't block login redirect
  }

  redirect("/journal");
}

export async function signUpAction(formData: FormData): Promise<{
  error?: string;
  message?: string;
}> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || password.length < 6) {
    return {
      error: "Please enter an email and a password of at least 6 characters.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    try {
      await ensureStarterThemes();
    } catch {
      // Ignore if migration hasn't run yet
    }
    redirect("/journal");
  }

  return {
    message:
      "Check your inbox to confirm your email address, then sign in here.",
  };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

async function ensureEntryId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  date: string
): Promise<string> {
  if (!isValidDateString(date)) {
    throw new Error("Invalid entry date.");
  }

  const { data: entry, error } = await supabase
    .from("entries")
    .upsert(
      { user_id: userId, date },
      { onConflict: "user_id,date" }
    )
    .select("id")
    .single<{ id: string }>();

  if (error || !entry) {
    throw new Error(error?.message ?? "Could not create or load entry.");
  }

  return entry.id;
}

export async function saveEntryBlocks(input: {
  date: string;
  blocks: Array<{
    id: string;
    position: number;
    content: BlockContent;
  }>;
}): Promise<{ entryId: string | null; savedAt: string }> {
  const { supabase, user } = await requireUser();

  if (!isValidDateString(input.date)) {
    throw new Error("Invalid entry date.");
  }

  const hasContent = input.blocks.some(
    (b) =>
      b.content.type === "photoBlock" ||
      b.content.text.trim().length > 0 ||
      Boolean(b.content.note?.trim())
  );

  const { data: existingEntry } = await supabase
    .from("entries")
    .select("id")
    .eq("user_id", user.id)
    .eq("date", input.date)
    .maybeSingle<{ id: string }>();

  if (!existingEntry && !hasContent && input.blocks.length <= 1) {
    return { entryId: null, savedAt: new Date().toISOString() };
  }

  const entryId =
    existingEntry?.id ?? (await ensureEntryId(supabase, user.id, input.date));

  const { data: existingBlocks, error: existingErr } = await supabase
    .from("blocks")
    .select("id")
    .eq("entry_id", entryId)
    .eq("user_id", user.id);

  if (existingErr) {
    throw new Error(existingErr.message);
  }

  const incomingIds = new Set(input.blocks.map((b) => b.id));
  const toDeleteIds = (existingBlocks ?? [])
    .map((b) => b.id as string)
    .filter((id) => !incomingIds.has(id));

  if (toDeleteIds.length > 0) {
    const { error: deleteErr } = await supabase
      .from("blocks")
      .delete()
      .in("id", toDeleteIds)
      .eq("user_id", user.id);

    if (deleteErr) {
      throw new Error(deleteErr.message);
    }
  }

  if (input.blocks.length > 0) {
    const rows = input.blocks.map((b) => ({
      id: b.id,
      user_id: user.id,
      entry_id: entryId,
      position: b.position,
      content: b.content,
    }));

    const { error: upsertErr } = await supabase
      .from("blocks")
      .upsert(rows, { onConflict: "id" });

    if (upsertErr) {
      throw new Error(upsertErr.message);
    }
  }

  revalidatePath(`/journal/${input.date}`);
  revalidatePath("/journal");
  revalidatePath("/themes");

  return { entryId, savedAt: new Date().toISOString() };
}

export async function createOrGetEntity(input: {
  type: EntityType;
  name: string;
}): Promise<Entity> {
  const { supabase, user } = await requireUser();
  const cleanName = input.name.trim();

  if (!cleanName) {
    throw new Error("Entity name cannot be empty.");
  }

  const slug = slugify(cleanName);

  const { data: existing, error: fetchError } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", input.type)
    .eq("slug", slug)
    .maybeSingle<Entity>();

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  if (existing) {
    return existing;
  }

  const { data: created, error: insertError } = await supabase
    .from("entities")
    .insert({
      user_id: user.id,
      type: input.type,
      name: cleanName,
      slug,
    })
    .select("*")
    .single<Entity>();

  if (insertError || !created) {
    throw new Error(insertError?.message ?? "Could not create entity.");
  }

  revalidatePath("/themes");
  return created;
}

export async function createThemeAction(name: string): Promise<Entity> {
  return createOrGetEntity({ type: "theme", name });
}

export async function attachEntityToBlock(input: {
  entryDate: string;
  blockId: string;
  entityId: string;
  position: number;
  content: BlockContent;
  relation?: BlockRelation | null;
  value?: number | null;
}): Promise<void> {
  const { supabase, user } = await requireUser();
  const entryId = await ensureEntryId(supabase, user.id, input.entryDate);

  const { error: blockErr } = await supabase.from("blocks").upsert(
    {
      id: input.blockId,
      user_id: user.id,
      entry_id: entryId,
      position: input.position,
      content: input.content,
    },
    { onConflict: "id" }
  );

  if (blockErr) {
    throw new Error(blockErr.message);
  }

  const { error: linkErr } = await supabase.from("block_entities").upsert(
    {
      block_id: input.blockId,
      entity_id: input.entityId,
      user_id: user.id,
      relation: input.relation ?? null,
      value: input.value ?? null,
    },
    { onConflict: "block_id,entity_id" }
  );

  if (linkErr) {
    throw new Error(linkErr.message);
  }

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/journal");
  revalidatePath("/themes");
}

export async function detachEntityFromBlock(input: {
  entryDate: string;
  blockId: string;
  entityId: string;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("block_entities")
    .delete()
    .eq("block_id", input.blockId)
    .eq("entity_id", input.entityId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/journal");
  revalidatePath("/themes");
}

export async function updateBlockNoteAction(input: {
  entryDate: string;
  blockId: string;
  position: number;
  content: BlockContent;
}): Promise<void> {
  const { supabase, user } = await requireUser();
  const entryId = await ensureEntryId(supabase, user.id, input.entryDate);

  const { error } = await supabase.from("blocks").upsert(
    {
      id: input.blockId,
      user_id: user.id,
      entry_id: entryId,
      position: input.position,
      content: input.content,
    },
    { onConflict: "id" }
  );

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/journal/${input.entryDate}`);
}

export async function deleteBlockAction(input: {
  entryDate: string;
  blockId: string;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("blocks")
    .delete()
    .eq("id", input.blockId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/journal");
  revalidatePath("/themes");
}

export async function restoreBlockAction(input: {
  entryDate: string;
  block: {
    id: string;
    position: number;
    content: BlockContent;
    sentiment: Sentiment | null;
    importance: number | null;
    entityIds: string[];
  };
}): Promise<void> {
  const { supabase, user } = await requireUser();
  const entryId = await ensureEntryId(supabase, user.id, input.entryDate);

  const { error: blockErr } = await supabase.from("blocks").upsert(
    {
      id: input.block.id,
      user_id: user.id,
      entry_id: entryId,
      position: input.block.position,
      content: input.block.content,
      sentiment: input.block.sentiment,
      importance: input.block.importance,
    },
    { onConflict: "id" }
  );

  if (blockErr) {
    throw new Error(blockErr.message);
  }

  if (input.block.entityIds.length > 0) {
    const tagRows = input.block.entityIds.map((entityId) => ({
      block_id: input.block.id,
      entity_id: entityId,
      user_id: user.id,
    }));

    const { error: tagErr } = await supabase
      .from("block_entities")
      .upsert(tagRows, { onConflict: "block_id,entity_id" });

    if (tagErr) {
      throw new Error(tagErr.message);
    }
  }

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/journal");
  revalidatePath("/themes");
}

export async function uploadBlockPhotoAction(
  formData: FormData
): Promise<{ media: MediaItem }> {
  const { supabase, user } = await requireUser();

  const file = formData.get("file");
  const entryDate = String(formData.get("entryDate") ?? "");
  const blockId = String(formData.get("blockId") ?? "");
  const position = Number(formData.get("position") ?? 0);
  const takenAtRaw = formData.get("takenAt");
  const takenAt =
    typeof takenAtRaw === "string" && takenAtRaw.trim() ? takenAtRaw.trim() : null;
  const widthRaw = Number(formData.get("width"));
  const heightRaw = Number(formData.get("height"));
  const width = Number.isFinite(widthRaw) && widthRaw > 0 ? Math.round(widthRaw) : null;
  const height = Number.isFinite(heightRaw) && heightRaw > 0 ? Math.round(heightRaw) : null;
  const caption = String(formData.get("caption") ?? "").trim();
  const alt = String(formData.get("alt") ?? "").trim();
  const inheritRaw = formData.get("inheritEntityIds");

  if (!(file instanceof File)) {
    throw new Error("Please select an image file.");
  }
  if (!isValidDateString(entryDate) || !blockId) {
    throw new Error("Invalid entry date or block ID.");
  }

  const entryId = await ensureEntryId(supabase, user.id, entryDate);
  const mediaId = crypto.randomUUID();
  const ext = (file.name.split(".").pop() ?? "jpg").replace(/[^a-zA-Z0-9]/g, "") || "jpg";
  const storagePath = `${user.id}/${blockId}/${mediaId}.${ext}`;

  const bytes = await file.arrayBuffer();
  const { error: uploadErr } = await supabase.storage
    .from("journal-media")
    .upload(storagePath, bytes, {
      contentType: file.type || "image/jpeg",
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(uploadErr.message);
  }

  const blockContent: BlockContent = {
    type: "photoBlock",
    text: caption || alt || "",
    caption: caption || undefined,
    alt: alt || undefined,
    node: {
      type: "photoBlock",
      attrs: {
        blockId,
        mediaId,
        caption,
        alt,
        width,
        height,
        takenAt,
      },
    },
  };

  const { error: blockErr } = await supabase.from("blocks").upsert(
    {
      id: blockId,
      user_id: user.id,
      entry_id: entryId,
      position,
      content: blockContent,
    },
    { onConflict: "id" }
  );

  if (blockErr) {
    throw new Error(blockErr.message);
  }

  if (typeof inheritRaw === "string" && inheritRaw) {
    try {
      const entityIds = JSON.parse(inheritRaw) as string[];
      if (Array.isArray(entityIds) && entityIds.length > 0) {
        const rows = entityIds.map((entityId) => ({
          block_id: blockId,
          entity_id: entityId,
          user_id: user.id,
        }));
        await supabase
          .from("block_entities")
          .upsert(rows, { onConflict: "block_id,entity_id" });
      }
    } catch {
      // Ignore invalid inherited list
    }
  }

  const { data: mediaRow, error: mediaErr } = await supabase
    .from("media")
    .insert({
      id: mediaId,
      user_id: user.id,
      block_id: blockId,
      type: "photo",
      storage_path: storagePath,
      taken_at: takenAt,
      width,
      height,
    })
    .select("*")
    .single<MediaItem>();

  if (mediaErr || !mediaRow) {
    throw new Error(mediaErr?.message ?? "Could not save media metadata.");
  }

  const { data: signedData } = await supabase.storage
    .from("journal-media")
    .createSignedUrl(storagePath, 60 * 60);

  revalidatePath(`/journal/${entryDate}`);
  revalidatePath("/journal");
  revalidatePath("/themes");

  return {
    media: {
      ...mediaRow,
      signedUrl: signedData?.signedUrl,
      caption: caption || null,
      alt: alt || null,
      entryDate,
    },
  };
}

export async function searchJournalAction(
  query: string
): Promise<SearchResults> {
  await requireUser();
  return searchJournal(query);
}

export async function bulkImportEntriesAction(
  drafts: Array<{ date: string; text: string }>
): Promise<{ importedCount: number }> {
  const { supabase, user } = await requireUser();
  let importedCount = 0;

  for (const draft of drafts) {
    const cleanText = draft.text.trim();
    if (!isValidDateString(draft.date) || !cleanText) continue;

    const entryId = await ensureEntryId(supabase, user.id, draft.date);

    const { data: existingBlocks } = await supabase
      .from("blocks")
      .select("position")
      .eq("entry_id", entryId)
      .eq("user_id", user.id)
      .order("position", { ascending: false })
      .limit(1);

    let nextPos =
      existingBlocks && existingBlocks[0]
        ? Number(existingBlocks[0].position) + 1
        : 0;

    const paragraphs = cleanText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const rows = paragraphs.map((line) => {
      const blockId = crypto.randomUUID();
      const content: BlockContent = {
        type: "paragraph",
        text: line,
        node: {
          type: "paragraph",
          attrs: { blockId },
          content: [{ type: "text", text: line }],
        },
      };
      return {
        id: blockId,
        user_id: user.id,
        entry_id: entryId,
        position: nextPos++,
        content,
      };
    });

    if (rows.length > 0) {
      const { error } = await supabase.from("blocks").insert(rows);
      if (error) throw new Error(error.message);
      importedCount += 1;
    }
  }

  revalidatePath("/journal");
  revalidatePath("/themes");
  return { importedCount };
}

export async function updateBlockSentimentAction(input: {
  entryDate: string;
  blockId: string;
  sentiment: Sentiment | null;
  position?: number;
  content?: BlockContent;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  if (input.content !== undefined && input.position !== undefined) {
    const entryId = await ensureEntryId(supabase, user.id, input.entryDate);
    const { error } = await supabase.from("blocks").upsert(
      {
        id: input.blockId,
        user_id: user.id,
        entry_id: entryId,
        position: input.position,
        content: input.content,
        sentiment: input.sentiment,
      },
      { onConflict: "id" }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("blocks")
      .update({ sentiment: input.sentiment })
      .eq("id", input.blockId)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
  }

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/people");
  revalidatePath("/themes");
  revalidatePath("/books");
}

export async function uploadPersonAvatarAction(
  formData: FormData
): Promise<{ avatarUrl: string; avatarPath: string }> {
  const { supabase, user } = await requireUser();
  const file = formData.get("file");
  const entityId = String(formData.get("entityId") ?? "");

  if (!(file instanceof File) || !entityId) {
    throw new Error("Please select an image file.");
  }

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("*")
    .eq("id", entityId)
    .eq("user_id", user.id)
    .eq("type", "person")
    .single<Entity>();

  if (entErr || !entity) {
    throw new Error("Person not found.");
  }

  const ext =
    (file.name.split(".").pop() ?? "jpg").replace(/[^a-zA-Z0-9]/g, "") || "jpg";
  const storagePath = `${user.id}/avatars/${entityId}/${crypto.randomUUID()}.${ext}`;
  const bytes = await file.arrayBuffer();

  const { error: uploadErr } = await supabase.storage
    .from("journal-media")
    .upload(storagePath, bytes, {
      contentType: file.type || "image/jpeg",
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(uploadErr.message);
  }

  const nextMeta: PersonMeta = {
    ...((entity.meta ?? {}) as PersonMeta),
    avatar_path: storagePath,
  };

  const { error: updateErr } = await supabase
    .from("entities")
    .update({ meta: nextMeta })
    .eq("id", entityId)
    .eq("user_id", user.id);

  if (updateErr) throw new Error(updateErr.message);

  const { data: signedData } = await supabase.storage
    .from("journal-media")
    .createSignedUrl(storagePath, 60 * 60);

  revalidatePath("/people");
  revalidatePath(`/people/${entityId}`);

  return {
    avatarUrl: signedData?.signedUrl ?? "",
    avatarPath: storagePath,
  };
}

export async function updatePersonMetaAction(input: {
  entityId: string;
  how_we_met?: string;
  birthday?: string;
  pinned_note?: string;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("meta")
    .eq("id", input.entityId)
    .eq("user_id", user.id)
    .eq("type", "person")
    .single<{ meta: Record<string, unknown> }>();

  if (entErr || !entity) {
    throw new Error("Person not found.");
  }

  const nextMeta: PersonMeta = {
    ...((entity.meta ?? {}) as PersonMeta),
    how_we_met: input.how_we_met?.trim() ?? "",
    birthday: input.birthday?.trim() ?? "",
    pinned_note: input.pinned_note?.trim() ?? "",
  };

  const { error } = await supabase
    .from("entities")
    .update({ meta: nextMeta })
    .eq("id", input.entityId)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath("/people");
  revalidatePath(`/people/${input.entityId}`);
}

export async function updatePersonStatusMarkersAction(input: {
  entityId: string;
  status_markers: PersonStatusMarker[];
}): Promise<void> {
  const { supabase, user } = await requireUser();

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("meta")
    .eq("id", input.entityId)
    .eq("user_id", user.id)
    .eq("type", "person")
    .single<{ meta: Record<string, unknown> }>();

  if (entErr || !entity) {
    throw new Error("Person not found.");
  }

  const cleanMarkers = input.status_markers
    .filter((m) => m.label.trim().length > 0 && m.date.trim().length > 0)
    .map((m) => ({ label: m.label.trim(), date: m.date.trim() }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const nextMeta: PersonMeta = {
    ...((entity.meta ?? {}) as PersonMeta),
    status_markers: cleanMarkers,
  };

  const { error } = await supabase
    .from("entities")
    .update({ meta: nextMeta })
    .eq("id", input.entityId)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath("/people");
  revalidatePath(`/people/${input.entityId}`);
}

export async function searchOpenLibraryAction(
  query: string
): Promise<OpenLibraryCandidate[]> {
  await requireUser();
  const q = query.trim();
  if (!q) return [];

  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
      q
    )}&limit=6&fields=key,title,author_name,cover_i,first_publish_year`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      docs?: Array<{
        key?: string;
        title?: string;
        author_name?: string[];
        cover_i?: number;
        first_publish_year?: number;
      }>;
    };

    return (json.docs ?? [])
      .filter((d) => Boolean(d.title))
      .map((d) => ({
        title: d.title ?? "",
        author: d.author_name?.[0] ?? "",
        openLibraryKey: d.key ?? "",
        coverUrl: d.cover_i
          ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`
          : null,
        firstPublishYear: d.first_publish_year ?? null,
      }));
  } catch {
    return [];
  }
}

export async function createOrUpdateBookAction(input: {
  entityId?: string;
  title: string;
  author?: string;
  open_library_key?: string | null;
  cover_url?: string | null;
  read_date?: string;
}): Promise<Entity> {
  const { supabase, user } = await requireUser();
  const cleanTitle = input.title.trim();
  if (!cleanTitle) throw new Error("Book title cannot be empty.");

  if (input.entityId) {
    const { data: existing, error: fetchErr } = await supabase
      .from("entities")
      .select("*")
      .eq("id", input.entityId)
      .eq("user_id", user.id)
      .eq("type", "book")
      .single<Entity>();

    if (fetchErr || !existing) throw new Error("Book not found.");

    const nextMeta: BookMeta = {
      ...((existing.meta ?? {}) as BookMeta),
      author: input.author?.trim() ?? ((existing.meta ?? {}) as BookMeta).author,
      open_library_key:
        input.open_library_key !== undefined
          ? input.open_library_key ?? undefined
          : ((existing.meta ?? {}) as BookMeta).open_library_key,
      cover_url:
        input.cover_url !== undefined
          ? input.cover_url ?? undefined
          : ((existing.meta ?? {}) as BookMeta).cover_url,
      read_date:
        input.read_date !== undefined
          ? input.read_date.trim() || undefined
          : ((existing.meta ?? {}) as BookMeta).read_date,
    };

    const { data: updated, error: updErr } = await supabase
      .from("entities")
      .update({ name: cleanTitle, meta: nextMeta })
      .eq("id", existing.id)
      .eq("user_id", user.id)
      .select("*")
      .single<Entity>();

    if (updErr || !updated) {
      throw new Error(updErr?.message ?? "Could not update book.");
    }

    revalidatePath("/books");
    revalidatePath(`/books/${existing.id}`);
    return updated;
  }

  const slug = slugify(cleanTitle);
  const { data: existingBySlug } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "book")
    .eq("slug", slug)
    .maybeSingle<Entity>();

  if (existingBySlug) {
    return existingBySlug;
  }

  const meta: BookMeta = {
    ...(input.author?.trim() ? { author: input.author.trim() } : {}),
    ...(input.open_library_key ? { open_library_key: input.open_library_key } : {}),
    ...(input.cover_url ? { cover_url: input.cover_url } : {}),
    ...(input.read_date?.trim() ? { read_date: input.read_date.trim() } : {}),
  };

  const { data: created, error: insErr } = await supabase
    .from("entities")
    .insert({
      user_id: user.id,
      type: "book",
      name: cleanTitle,
      slug,
      meta,
    })
    .select("*")
    .single<Entity>();

  if (insErr || !created) {
    throw new Error(insErr?.message ?? "Could not create book.");
  }

  revalidatePath("/books");
  return created;
}

export async function updateBlockEntityLinkAction(input: {
  blockId: string;
  entityId: string;
  relation: BlockRelation | null;
  stage: BookChainStage | null;
  entryDate: string;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("block_entities")
    .update({
      relation: input.relation,
      value: input.stage,
    })
    .eq("block_id", input.blockId)
    .eq("entity_id", input.entityId)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath(`/books/${input.entityId}`);
  revalidatePath(`/journal/${input.entryDate}`);
}

export async function updateBlockImportanceAction(input: {
  entryDate: string;
  blockId: string;
  importance: number | null;
  position?: number;
  content?: BlockContent;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  if (
    input.importance !== null &&
    (!Number.isInteger(input.importance) ||
      input.importance < 1 ||
      input.importance > 10)
  ) {
    throw new Error("Importance must be between 1 and 10.");
  }

  if (input.content !== undefined && input.position !== undefined) {
    const entryId = await ensureEntryId(supabase, user.id, input.entryDate);
    const { error } = await supabase.from("blocks").upsert(
      {
        id: input.blockId,
        user_id: user.id,
        entry_id: entryId,
        position: input.position,
        content: input.content,
        importance: input.importance,
      },
      { onConflict: "id" }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("blocks")
      .update({ importance: input.importance })
      .eq("id", input.blockId)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
  }

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/review");
  revalidatePath("/turning-points");
  revalidatePath("/people");
}

export async function updateBlockTraitValueAction(input: {
  entryDate: string;
  blockId: string;
  entityId: string;
  value: number;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  if (!Number.isInteger(input.value) || input.value < 1 || input.value > 5) {
    throw new Error("Growth intensity must be between 1 and 5.");
  }

  const { error } = await supabase
    .from("block_entities")
    .update({ value: input.value })
    .eq("block_id", input.blockId)
    .eq("entity_id", input.entityId)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath(`/journal/${input.entryDate}`);
  revalidatePath("/growth");
}

export async function createBlockLinkAction(input: {
  fromBlock: string;
  toBlock: string;
  kind: BlockLinkKind;
  entryDate?: string;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  if (!input.fromBlock || !input.toBlock || input.fromBlock === input.toBlock) {
    throw new Error("Please select two distinct blocks to link.");
  }

  const { error } = await supabase.from("block_links").upsert(
    {
      from_block: input.fromBlock,
      to_block: input.toBlock,
      user_id: user.id,
      kind: input.kind,
    },
    { onConflict: "from_block,to_block" }
  );

  if (error) throw new Error(error.message);

  revalidatePath("/turning-points");
  if (input.entryDate) {
    revalidatePath(`/journal/${input.entryDate}`);
  }
}

export async function deleteBlockLinkAction(input: {
  fromBlock: string;
  toBlock: string;
}): Promise<void> {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("block_links")
    .delete()
    .eq("from_block", input.fromBlock)
    .eq("to_block", input.toBlock)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath("/turning-points");
}

export async function getBlockRippleAction(
  rootBlockId: string
): Promise<RippleGraphData> {
  await requireUser();
  return getBlockRipple(rootBlockId);
}

export async function renameEntityAction(input: {
  entityId: string;
  name: string;
}): Promise<Entity> {
  const { supabase, user } = await requireUser();
  const cleanName = input.name.trim();
  if (!cleanName) throw new Error("Name cannot be empty.");

  const { data, error } = await supabase
    .from("entities")
    .update({ name: cleanName, slug: slugify(cleanName) })
    .eq("id", input.entityId)
    .eq("user_id", user.id)
    .select("*")
    .single<Entity>();

  if (error || !data) {
    throw new Error(error?.message ?? "Could not rename entity.");
  }

  revalidatePath("/themes");
  revalidatePath("/settings");
  revalidatePath("/journal");
  revalidatePath("/");
  return data;
}

export async function deleteEntityAction(entityId: string): Promise<void> {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("entities")
    .delete()
    .eq("id", entityId)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath("/themes");
  revalidatePath("/settings");
  revalidatePath("/journal");
  revalidatePath("/");
}

export async function updatePasswordAction(
  newPassword: string
): Promise<{ error?: string }> {
  if (newPassword.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: error.message };
  return {};
}
