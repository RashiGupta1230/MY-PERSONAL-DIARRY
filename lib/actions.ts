"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  BlockContent,
  BlockRelation,
  Entity,
  EntityType,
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
    (b) => b.content.text.trim().length > 0 || Boolean(b.content.note?.trim())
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

  return created;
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

  // Ensure block row exists before linking block_entities (prevents race with 800ms autosave)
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
}
