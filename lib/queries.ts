import { createClient } from "@/lib/supabase/server";
import type {
  Block,
  BlockEntityTag,
  BlockWithTags,
  Entity,
  EntityType,
  Entry,
  EntrySummary,
  EntryWithBlocks,
  MediaItem,
  SearchBlockResult,
  SearchResults,
  Sentiment,
  ThemeMoment,
  ThemeSummary,
} from "@/lib/types";

async function signMediaUrls(
  supabase: Awaited<ReturnType<typeof createClient>>,
  items: MediaItem[]
): Promise<MediaItem[]> {
  if (items.length === 0) return items;
  const paths = items.map((m) => m.storage_path);
  const { data } = await supabase.storage
    .from("journal-media")
    .createSignedUrls(paths, 60 * 60);

  const urlMap = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) {
      urlMap.set(row.path, row.signedUrl);
    }
  }

  return items.map((m) => ({
    ...m,
    signedUrl: urlMap.get(m.storage_path),
  }));
}

export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function getEntryWithBlocks(
  date: string
): Promise<EntryWithBlocks> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { entry: null, blocks: [] };
  }

  const { data: entry, error: entryError } = await supabase
    .from("entries")
    .select("*")
    .eq("user_id", user.id)
    .eq("date", date)
    .maybeSingle<Entry>();

  if (entryError) {
    throw new Error(entryError.message);
  }

  if (!entry) {
    return { entry: null, blocks: [] };
  }

  const { data: blockRows, error: blocksError } = await supabase
    .from("blocks")
    .select("*")
    .eq("entry_id", entry.id)
    .eq("user_id", user.id)
    .order("position", { ascending: true })
    .returns<Block[]>();

  if (blocksError) {
    throw new Error(blocksError.message);
  }

  const blocks = blockRows ?? [];
  if (blocks.length === 0) {
    return { entry, blocks: [] };
  }

  const blockIds = blocks.map((b) => b.id);
  const [tagsResult, mediaResult] = await Promise.all([
    supabase
      .from("block_entities")
      .select("block_id, relation, value, entity:entities(*)")
      .in("block_id", blockIds)
      .eq("user_id", user.id),
    supabase
      .from("media")
      .select("*")
      .in("block_id", blockIds)
      .eq("user_id", user.id)
      .returns<MediaItem[]>(),
  ]);

  if (tagsResult.error) {
    throw new Error(tagsResult.error.message);
  }
  if (mediaResult.error) {
    throw new Error(mediaResult.error.message);
  }

  const tagsByBlockId = new Map<string, BlockEntityTag[]>();
  for (const row of tagsResult.data ?? []) {
    const rawEntity = Array.isArray(row.entity) ? row.entity[0] : row.entity;
    if (!rawEntity) continue;
    const entity = rawEntity as Entity;
    const list = tagsByBlockId.get(row.block_id) ?? [];
    list.push({
      entity,
      relation: (row.relation as BlockEntityTag["relation"]) ?? null,
      value: typeof row.value === "number" ? row.value : null,
    });
    tagsByBlockId.set(row.block_id, list);
  }

  const signedMedia = await signMediaUrls(supabase, mediaResult.data ?? []);
  const mediaByBlockId = new Map<string, MediaItem[]>();
  for (const m of signedMedia) {
    if (!m.block_id) continue;
    const list = mediaByBlockId.get(m.block_id) ?? [];
    list.push({ ...m, entryDate: entry.date });
    mediaByBlockId.set(m.block_id, list);
  }

  const blocksWithTags: BlockWithTags[] = blocks.map((b) => {
    const tags = tagsByBlockId.get(b.id) ?? [];
    const blockEntities = tags.map((t) => t.entity);
    const media = (mediaByBlockId.get(b.id) ?? []).map((m) => ({
      ...m,
      caption: b.content?.caption ?? null,
      alt: b.content?.alt ?? null,
      tags: blockEntities,
    }));
    return {
      ...b,
      tags,
      media,
    };
  });

  return { entry, blocks: blocksWithTags };
}

export async function listEntries(limit = 100): Promise<EntrySummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: entries, error: entriesError } = await supabase
    .from("entries")
    .select("*")
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .limit(limit)
    .returns<Entry[]>();

  if (entriesError) {
    throw new Error(entriesError.message);
  }

  if (!entries || entries.length === 0) return [];

  const entryIds = entries.map((e) => e.id);
  const { data: blocks, error: blocksError } = await supabase
    .from("blocks")
    .select("id, entry_id, position, plain_text, content")
    .in("entry_id", entryIds)
    .eq("user_id", user.id)
    .order("position", { ascending: true });

  if (blocksError) {
    throw new Error(blocksError.message);
  }

  const blockIds = (blocks ?? []).map((b) => b.id);
  const blockEntitiesMap = new Map<string, Entity[]>();
  const mediaByBlockId = new Map<string, MediaItem>();

  if (blockIds.length > 0) {
    const [tagsRes, mediaRes] = await Promise.all([
      supabase
        .from("block_entities")
        .select("block_id, entity:entities(*)")
        .in("block_id", blockIds)
        .eq("user_id", user.id),
      supabase
        .from("media")
        .select("*")
        .in("block_id", blockIds)
        .eq("user_id", user.id)
        .eq("type", "photo")
        .returns<MediaItem[]>(),
    ]);

    if (tagsRes.error) throw new Error(tagsRes.error.message);
    if (mediaRes.error) throw new Error(mediaRes.error.message);

    for (const row of tagsRes.data ?? []) {
      const rawEntity = Array.isArray(row.entity) ? row.entity[0] : row.entity;
      if (!rawEntity) continue;
      const list = blockEntitiesMap.get(row.block_id) ?? [];
      list.push(rawEntity as Entity);
      blockEntitiesMap.set(row.block_id, list);
    }

    const signedMedia = await signMediaUrls(supabase, mediaRes.data ?? []);
    for (const m of signedMedia) {
      if (m.block_id && !mediaByBlockId.has(m.block_id)) {
        mediaByBlockId.set(m.block_id, m);
      }
    }
  }

  const blocksByEntry = new Map<
    string,
    Array<{ id: string; plain_text: string | null }>
  >();
  for (const b of blocks ?? []) {
    const list = blocksByEntry.get(b.entry_id) ?? [];
    list.push({ id: b.id, plain_text: b.plain_text });
    blocksByEntry.set(b.entry_id, list);
  }

  return entries.map((entry) => {
    const entryBlocks = blocksByEntry.get(entry.id) ?? [];
    const firstNonEmpty = entryBlocks.find(
      (b) => (b.plain_text ?? "").trim().length > 0
    );
    const seenEntityIds = new Set<string>();
    const uniqueTags: Entity[] = [];
    let thumbnail: MediaItem | null = null;

    for (const b of entryBlocks) {
      if (!thumbnail) {
        const m = mediaByBlockId.get(b.id);
        if (m) thumbnail = { ...m, entryDate: entry.date };
      }
      for (const ent of blockEntitiesMap.get(b.id) ?? []) {
        if (!seenEntityIds.has(ent.id)) {
          seenEntityIds.add(ent.id);
          uniqueTags.push(ent);
        }
      }
    }

    return {
      id: entry.id,
      date: entry.date,
      firstLine: firstNonEmpty?.plain_text?.trim() ?? "",
      blockCount: entryBlocks.length,
      tags: uniqueTags,
      thumbnail,
    };
  });
}

export async function listEntryDatesInMonth(
  year: number,
  month: number
): Promise<string[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(
    lastDay
  ).padStart(2, "0")}`;

  const { data, error } = await supabase
    .from("entries")
    .select("date")
    .eq("user_id", user.id)
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => row.date as string);
}

export async function listEntities(types?: EntityType[]): Promise<Entity[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  let query = supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (types && types.length > 0) {
    query = query.in("type", types);
  }

  const { data, error } = await query.returns<Entity[]>();
  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function getEntityById(id: string): Promise<Entity | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("id", id)
    .maybeSingle<Entity>();

  if (error) throw new Error(error.message);
  return data ?? null;
}

export async function listThemeSummaries(): Promise<ThemeSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: themes, error: themeErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "theme")
    .order("name", { ascending: true })
    .returns<Entity[]>();

  if (themeErr) throw new Error(themeErr.message);
  if (!themes || themes.length === 0) return [];

  const themeIds = themes.map((t) => t.id);
  const { data: links, error: linkErr } = await supabase
    .from("block_entities")
    .select("entity_id, block:blocks(entry:entries(date))")
    .in("entity_id", themeIds)
    .eq("user_id", user.id);

  if (linkErr) throw new Error(linkErr.message);

  const statsMap = new Map<
    string,
    { count: number; minYear: number | null; maxYear: number | null }
  >();

  for (const row of links ?? []) {
    const entityId = row.entity_id as string;
    const rawBlock = Array.isArray(row.block) ? row.block[0] : row.block;
    const rawEntry = rawBlock
      ? Array.isArray((rawBlock as { entry?: unknown }).entry)
        ? ((rawBlock as { entry: unknown[] }).entry[0] as { date?: string })
        : ((rawBlock as { entry?: { date?: string } }).entry ?? null)
      : null;

    const year = rawEntry?.date ? Number(rawEntry.date.slice(0, 4)) : null;
    const cur = statsMap.get(entityId) ?? {
      count: 0,
      minYear: null,
      maxYear: null,
    };
    cur.count += 1;
    if (year && !Number.isNaN(year)) {
      cur.minYear = cur.minYear === null ? year : Math.min(cur.minYear, year);
      cur.maxYear = cur.maxYear === null ? year : Math.max(cur.maxYear, year);
    }
    statsMap.set(entityId, cur);
  }

  return themes.map((entity) => {
    const s = statsMap.get(entity.id);
    return {
      entity,
      momentCount: s?.count ?? 0,
      minYear: s?.minYear ?? null,
      maxYear: s?.maxYear ?? null,
    };
  });
}

export async function getThemeTimeline(
  slug: string,
  filters?: {
    minYear?: number;
    maxYear?: number;
    sentiment?: Sentiment;
    turningPointsOnly?: boolean;
  }
): Promise<{
  entity: Entity | null;
  moments: ThemeMoment[];
  availableYears: number[];
  totalCount: number;
  minYear: number | null;
  maxYear: number | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      entity: null,
      moments: [],
      availableYears: [],
      totalCount: 0,
      minYear: null,
      maxYear: null,
    };
  }

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "theme")
    .eq("slug", slug)
    .maybeSingle<Entity>();

  if (entErr) throw new Error(entErr.message);
  if (!entity) {
    return {
      entity: null,
      moments: [],
      availableYears: [],
      totalCount: 0,
      minYear: null,
      maxYear: null,
    };
  }

  const { data: tagLinks, error: linksErr } = await supabase
    .from("block_entities")
    .select("block_id")
    .eq("user_id", user.id)
    .eq("entity_id", entity.id);

  if (linksErr) throw new Error(linksErr.message);

  const blockIds = (tagLinks ?? []).map((r) => r.block_id as string);
  if (blockIds.length === 0) {
    return {
      entity,
      moments: [],
      availableYears: [],
      totalCount: 0,
      minYear: null,
      maxYear: null,
    };
  }

  const [blocksRes, allTagsRes, mediaRes] = await Promise.all([
    supabase
      .from("blocks")
      .select("id, position, plain_text, content, sentiment, importance, entry:entries(date)")
      .in("id", blockIds)
      .eq("user_id", user.id),
    supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", blockIds)
      .eq("user_id", user.id),
    supabase
      .from("media")
      .select("*")
      .in("block_id", blockIds)
      .eq("user_id", user.id)
      .returns<MediaItem[]>(),
  ]);

  if (blocksRes.error) throw new Error(blocksRes.error.message);
  if (allTagsRes.error) throw new Error(allTagsRes.error.message);
  if (mediaRes.error) throw new Error(mediaRes.error.message);

  const tagsByBlockId = new Map<string, Entity[]>();
  for (const row of allTagsRes.data ?? []) {
    const rawEnt = Array.isArray(row.entity) ? row.entity[0] : row.entity;
    if (!rawEnt) continue;
    const list = tagsByBlockId.get(row.block_id) ?? [];
    list.push(rawEnt as Entity);
    tagsByBlockId.set(row.block_id, list);
  }

  const signedMedia = await signMediaUrls(supabase, mediaRes.data ?? []);
  const mediaByBlockId = new Map<string, MediaItem[]>();
  for (const m of signedMedia) {
    if (!m.block_id) continue;
    const list = mediaByBlockId.get(m.block_id) ?? [];
    list.push(m);
    mediaByBlockId.set(m.block_id, list);
  }

  const allMoments: ThemeMoment[] = [];
  for (const row of blocksRes.data ?? []) {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;
    const year = Number(entryDate.slice(0, 4));
    const content = (row.content ?? {}) as { text?: string; caption?: string; alt?: string };
    const text = (row.plain_text ?? content.text ?? content.caption ?? "").trim();
    const tags = tagsByBlockId.get(row.id) ?? [];
    const media = (mediaByBlockId.get(row.id) ?? []).map((m) => ({
      ...m,
      entryDate,
      caption: content.caption ?? null,
      alt: content.alt ?? null,
      tags,
    }));

    allMoments.push({
      blockId: row.id,
      entryDate,
      year,
      text,
      sentiment: (row.sentiment as Sentiment | null) ?? null,
      importance: typeof row.importance === "number" ? row.importance : null,
      tags,
      media,
    });
  }

  allMoments.sort((a, b) => b.entryDate.localeCompare(a.entryDate));

  const yearSet = new Set<number>();
  for (const m of allMoments) yearSet.add(m.year);
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);
  const minYear =
    availableYears.length > 0 ? availableYears[availableYears.length - 1]! : null;
  const maxYear = availableYears.length > 0 ? availableYears[0]! : null;

  const filtered = allMoments.filter((m) => {
    if (filters?.minYear && m.year < filters.minYear) return false;
    if (filters?.maxYear && m.year > filters.maxYear) return false;
    if (filters?.sentiment && m.sentiment !== filters.sentiment) return false;
    if (filters?.turningPointsOnly && (m.importance ?? 0) < 8) return false;
    return true;
  });

  return {
    entity,
    moments: filtered,
    availableYears,
    totalCount: allMoments.length,
    minYear,
    maxYear,
  };
}

export async function getEntityPhotos(entityId: string): Promise<MediaItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: links, error: linkErr } = await supabase
    .from("block_entities")
    .select("block_id")
    .eq("user_id", user.id)
    .eq("entity_id", entityId);

  if (linkErr) throw new Error(linkErr.message);

  const blockIds = (links ?? []).map((l) => l.block_id as string);
  if (blockIds.length === 0) return [];

  const [mediaRes, blocksRes, tagsRes] = await Promise.all([
    supabase
      .from("media")
      .select("*")
      .in("block_id", blockIds)
      .eq("user_id", user.id)
      .eq("type", "photo")
      .returns<MediaItem[]>(),
    supabase
      .from("blocks")
      .select("id, content, entry:entries(date)")
      .in("id", blockIds)
      .eq("user_id", user.id),
    supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", blockIds)
      .eq("user_id", user.id),
  ]);

  if (mediaRes.error) throw new Error(mediaRes.error.message);
  if (blocksRes.error) throw new Error(blocksRes.error.message);
  if (tagsRes.error) throw new Error(tagsRes.error.message);

  const blockInfo = new Map<
    string,
    { date: string; caption: string | null; alt: string | null }
  >();
  for (const b of blocksRes.data ?? []) {
    const rawEntry = Array.isArray(b.entry) ? b.entry[0] : b.entry;
    const date = (rawEntry as { date?: string } | null)?.date ?? "";
    const content = (b.content ?? {}) as { caption?: string; alt?: string };
    blockInfo.set(b.id, {
      date,
      caption: content.caption ?? null,
      alt: content.alt ?? null,
    });
  }

  const tagsByBlock = new Map<string, Entity[]>();
  for (const row of tagsRes.data ?? []) {
    const rawEnt = Array.isArray(row.entity) ? row.entity[0] : row.entity;
    if (!rawEnt) continue;
    const list = tagsByBlock.get(row.block_id) ?? [];
    list.push(rawEnt as Entity);
    tagsByBlock.set(row.block_id, list);
  }

  const signed = await signMediaUrls(supabase, mediaRes.data ?? []);
  return signed
    .map((m) => {
      const info = m.block_id ? blockInfo.get(m.block_id) : undefined;
      return {
        ...m,
        entryDate: info?.date,
        caption: info?.caption ?? null,
        alt: info?.alt ?? null,
        tags: m.block_id ? tagsByBlock.get(m.block_id) ?? [] : [],
      };
    })
    .sort((a, b) => (b.entryDate ?? "").localeCompare(a.entryDate ?? ""));
}

export async function searchJournal(rawQuery: string): Promise<SearchResults> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { blocks: [], entities: [] };

  const q = rawQuery.trim();
  if (!q) {
    const { data: recentEntities } = await supabase
      .from("entities")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true })
      .limit(10)
      .returns<Entity[]>();

    return { blocks: [], entities: recentEntities ?? [] };
  }

  // Search entities across theme, person, book, trait
  const entitiesPromise = supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .ilike("name", `%${q}%`)
    .order("name", { ascending: true })
    .limit(12)
    .returns<Entity[]>();

  // Search blocks using Postgres FTS (websearch) + fallback ilike for partial words
  const ftsPromise = supabase
    .from("blocks")
    .select("id, plain_text, entry:entries(date)")
    .eq("user_id", user.id)
    .textSearch("plain_text", q, { type: "websearch", config: "english" })
    .limit(15);

  const ilikePromise = supabase
    .from("blocks")
    .select("id, plain_text, entry:entries(date)")
    .eq("user_id", user.id)
    .ilike("plain_text", `%${q}%`)
    .limit(10);

  const [entitiesRes, ftsRes, ilikeRes] = await Promise.all([
    entitiesPromise,
    ftsPromise,
    ilikePromise,
  ]);

  const seenBlockIds = new Set<string>();
  const combinedBlocks: Array<{ id: string; text: string; entryDate: string }> = [];

  for (const row of [...(ftsRes.data ?? []), ...(ilikeRes.data ?? [])]) {
    if (seenBlockIds.has(row.id)) continue;
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;
    seenBlockIds.add(row.id);
    combinedBlocks.push({
      id: row.id,
      text: (row.plain_text ?? "").trim(),
      entryDate,
    });
  }

  const blockIds = combinedBlocks.map((b) => b.id);
  const tagsByBlockId = new Map<string, Entity[]>();
  if (blockIds.length > 0) {
    const { data: tagRows } = await supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", blockIds)
      .eq("user_id", user.id);

    for (const row of tagRows ?? []) {
      const rawEnt = Array.isArray(row.entity) ? row.entity[0] : row.entity;
      if (!rawEnt) continue;
      const list = tagsByBlockId.get(row.block_id) ?? [];
      list.push(rawEnt as Entity);
      tagsByBlockId.set(row.block_id, list);
    }
  }

  const blocks: SearchBlockResult[] = combinedBlocks
    .slice(0, 15)
    .map((b) => ({
      blockId: b.id,
      entryDate: b.entryDate,
      text: b.text,
      tags: tagsByBlockId.get(b.id) ?? [],
    }));

  return {
    blocks,
    entities: entitiesRes.data ?? [],
  };
}
