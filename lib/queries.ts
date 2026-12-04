import { createClient } from "@/lib/supabase/server";
import type {
  Block,
  BookChainStage,
  BlockEntityTag,
  BlockLinkKind,
  BlockRelation,
  BlockWithTags,
  BookDetail,
  BookMeta,
  BookMoment,
  BookSummary,
  Entity,
  EntityType,
  Entry,
  EntrySummary,
  EntryWithBlocks,
  ExportBundle,
  GrowthPoint,
  GrowthTraitDetail,
  GrowthTraitSummary,
  HomeData,
  MediaItem,
  PersonDetail,
  PersonMeta,
  PersonSummary,
  ReviewBlockItem,
  RippleEdge,
  RippleGraphData,
  RippleNode,
  SearchBlockResult,
  SearchResults,
  Sentiment,
  ThemeMoment,
  ThemeSummary,
  TurningPointItem,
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

async function signStoragePaths(
  supabase: Awaited<ReturnType<typeof createClient>>,
  paths: string[]
): Promise<Map<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  const map = new Map<string, string>();
  if (unique.length === 0) return map;

  const { data } = await supabase.storage
    .from("journal-media")
    .createSignedUrls(unique, 60 * 60);

  for (const row of data ?? []) {
    if (row.path && row.signedUrl) {
      map.set(row.path, row.signedUrl);
    }
  }
  return map;
}

export async function listPeopleSummaries(): Promise<PersonSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: people, error: peopleErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "person")
    .order("name", { ascending: true })
    .returns<Entity[]>();

  if (peopleErr) throw new Error(peopleErr.message);
  if (!people || people.length === 0) return [];

  const personIds = people.map((p) => p.id);
  const { data: links, error: linksErr } = await supabase
    .from("block_entities")
    .select("entity_id")
    .in("entity_id", personIds)
    .eq("user_id", user.id);

  if (linksErr) throw new Error(linksErr.message);

  const counts = new Map<string, number>();
  for (const row of links ?? []) {
    const id = row.entity_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const avatarPaths = people
    .map((p) => ((p.meta ?? {}) as PersonMeta).avatar_path ?? "")
    .filter(Boolean);
  const signedAvatars = await signStoragePaths(supabase, avatarPaths);

  return people.map((entity) => {
    const meta = (entity.meta ?? {}) as PersonMeta;
    const markers = Array.isArray(meta.status_markers)
      ? [...meta.status_markers].sort((a, b) => a.date.localeCompare(b.date))
      : [];
    const currentStatus =
      markers.length > 0 ? markers[markers.length - 1]!.label : null;
    const avatarUrl = meta.avatar_path
      ? signedAvatars.get(meta.avatar_path) ?? null
      : null;

    return {
      entity,
      meta,
      avatarUrl,
      momentCount: counts.get(entity.id) ?? 0,
      currentStatus,
    };
  });
}

export async function getPersonDetail(
  id: string
): Promise<PersonDetail | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("id", id)
    .eq("type", "person")
    .maybeSingle<Entity>();

  if (entErr) throw new Error(entErr.message);
  if (!entity) return null;

  const meta = (entity.meta ?? {}) as PersonMeta;
  const avatarMap = meta.avatar_path
    ? await signStoragePaths(supabase, [meta.avatar_path])
    : new Map<string, string>();
  const avatarUrl = meta.avatar_path
    ? avatarMap.get(meta.avatar_path) ?? null
    : null;

  const { data: links, error: linksErr } = await supabase
    .from("block_entities")
    .select("block_id")
    .eq("user_id", user.id)
    .eq("entity_id", entity.id);

  if (linksErr) throw new Error(linksErr.message);

  const blockIds = (links ?? []).map((l) => l.block_id as string);
  if (blockIds.length === 0) {
    return {
      entity,
      meta,
      avatarUrl,
      firstMentioned: null,
      stats: {
        moments: 0,
        good: 0,
        neutral: 0,
        hard: 0,
        conflict: 0,
        important: 0,
      },
      monthlyCounts: [],
      moments: [],
      photos: [],
    };
  }

  const [blocksRes, allTagsRes, mediaRes] = await Promise.all([
    supabase
      .from("blocks")
      .select("id, plain_text, content, sentiment, importance, entry:entries(date)")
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

  const stats = {
    moments: 0,
    good: 0,
    neutral: 0,
    hard: 0,
    conflict: 0,
    important: 0,
  };
  let firstMentioned: string | null = null;
  const monthBuckets = new Map<string, number>();
  const moments: ThemeMoment[] = [];
  const photos: MediaItem[] = [];

  for (const row of blocksRes.data ?? []) {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;

    stats.moments += 1;
    const sentiment = (row.sentiment as Sentiment | null) ?? null;
    if (sentiment === "good") stats.good += 1;
    if (sentiment === "neutral") stats.neutral += 1;
    if (sentiment === "hard") stats.hard += 1;
    if (sentiment === "conflict") stats.conflict += 1;
    const importance = typeof row.importance === "number" ? row.importance : null;
    if (importance !== null && importance >= 6) stats.important += 1;

    if (!firstMentioned || entryDate < firstMentioned) {
      firstMentioned = entryDate;
    }

    const monthKey = entryDate.slice(0, 7);
    monthBuckets.set(monthKey, (monthBuckets.get(monthKey) ?? 0) + 1);

    const content = (row.content ?? {}) as {
      text?: string;
      caption?: string;
      alt?: string;
    };
    const text = (
      row.plain_text ??
      content.text ??
      content.caption ??
      ""
    ).trim();
    const tags = tagsByBlockId.get(row.id) ?? [];
    const blockMedia = (mediaByBlockId.get(row.id) ?? []).map((m) => ({
      ...m,
      entryDate,
      caption: content.caption ?? null,
      alt: content.alt ?? null,
      tags,
    }));

    for (const pm of blockMedia) {
      if (pm.type === "photo") photos.push(pm);
    }

    moments.push({
      blockId: row.id,
      entryDate,
      year: Number(entryDate.slice(0, 4)),
      text,
      sentiment,
      importance,
      tags,
      media: blockMedia,
    });
  }

  moments.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  photos.sort((a, b) => (b.entryDate ?? "").localeCompare(a.entryDate ?? ""));

  const monthlyCounts = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  return {
    entity,
    meta,
    avatarUrl,
    firstMentioned,
    stats,
    monthlyCounts,
    moments,
    photos,
  };
}

export async function listBookSummaries(): Promise<BookSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: books, error: bookErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "book")
    .order("name", { ascending: true })
    .returns<Entity[]>();

  if (bookErr) throw new Error(bookErr.message);
  if (!books || books.length === 0) return [];

  const bookIds = books.map((b) => b.id);
  const { data: links, error: linksErr } = await supabase
    .from("block_entities")
    .select("entity_id")
    .in("entity_id", bookIds)
    .eq("user_id", user.id);

  if (linksErr) throw new Error(linksErr.message);

  const counts = new Map<string, number>();
  for (const row of links ?? []) {
    const id = row.entity_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return books.map((entity) => ({
    entity,
    meta: (entity.meta ?? {}) as BookMeta,
    momentCount: counts.get(entity.id) ?? 0,
  }));
}

function resolveBookStage(
  explicitValue: number | null,
  isQuote: boolean,
  relation: BlockRelation | null
): BookChainStage {
  if (
    explicitValue === 1 ||
    explicitValue === 2 ||
    explicitValue === 3 ||
    explicitValue === 4
  ) {
    return explicitValue;
  }
  if (isQuote) return 1;
  if (relation === "inspired") return 2;
  if (relation === "applied") return 3;
  if (relation === "contradicted") return 4;
  return 2;
}

export async function getBookDetail(id: string): Promise<BookDetail | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("id", id)
    .eq("type", "book")
    .maybeSingle<Entity>();

  if (entErr) throw new Error(entErr.message);
  if (!entity) return null;

  const meta = (entity.meta ?? {}) as BookMeta;

  const { data: links, error: linksErr } = await supabase
    .from("block_entities")
    .select("block_id, relation, value")
    .eq("user_id", user.id)
    .eq("entity_id", entity.id);

  if (linksErr) throw new Error(linksErr.message);

  const linkMap = new Map<
    string,
    { relation: BlockRelation | null; value: number | null }
  >();
  const blockIds: string[] = [];
  for (const row of links ?? []) {
    const bId = row.block_id as string;
    blockIds.push(bId);
    linkMap.set(bId, {
      relation: (row.relation as BlockRelation | null) ?? null,
      value: typeof row.value === "number" ? row.value : null,
    });
  }

  if (blockIds.length === 0) {
    return { entity, meta, moments: [] };
  }

  const [blocksRes, allTagsRes, mediaRes] = await Promise.all([
    supabase
      .from("blocks")
      .select("id, plain_text, content, sentiment, importance, entry:entries(date)")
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

  const moments: BookMoment[] = [];
  for (const row of blocksRes.data ?? []) {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;

    const content = (row.content ?? {}) as {
      type?: string;
      text?: string;
      caption?: string;
      alt?: string;
    };
    const isQuote = content.type === "blockquote";
    const text = (
      row.plain_text ??
      content.text ??
      content.caption ??
      ""
    ).trim();
    const linkInfo = linkMap.get(row.id) ?? { relation: null, value: null };
    const tags = tagsByBlockId.get(row.id) ?? [];

    moments.push({
      blockId: row.id,
      entryDate,
      year: Number(entryDate.slice(0, 4)),
      text,
      sentiment: (row.sentiment as Sentiment | null) ?? null,
      importance: typeof row.importance === "number" ? row.importance : null,
      tags,
      media: (mediaByBlockId.get(row.id) ?? []).map((m) => ({
        ...m,
        entryDate,
        caption: content.caption ?? null,
        alt: content.alt ?? null,
        tags,
      })),
      relation: linkInfo.relation,
      stage: resolveBookStage(linkInfo.value, isQuote, linkInfo.relation),
      isQuote,
    });
  }

  moments.sort((a, b) => a.entryDate.localeCompare(b.entryDate));
  return { entity, meta, moments };
}

export async function listGrowthTraits(): Promise<GrowthTraitSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: traits, error: traitsErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "trait")
    .order("name", { ascending: true })
    .returns<Entity[]>();

  if (traitsErr) throw new Error(traitsErr.message);
  if (!traits || traits.length === 0) return [];

  const traitIds = traits.map((t) => t.id);
  const { data: links, error: linksErr } = await supabase
    .from("block_entities")
    .select(
      "entity_id, value, block:blocks(id, plain_text, content, sentiment, entry:entries(date))"
    )
    .in("entity_id", traitIds)
    .eq("user_id", user.id);

  if (linksErr) throw new Error(linksErr.message);

  const pointsByTrait = new Map<string, GrowthPoint[]>();
  for (const row of links ?? []) {
    const entityId = row.entity_id as string;
    const rawBlock = Array.isArray(row.block) ? row.block[0] : row.block;
    if (!rawBlock) continue;
    const b = rawBlock as {
      id: string;
      plain_text: string | null;
      content: { text?: string; caption?: string } | null;
      sentiment: Sentiment | null;
      entry: { date: string } | Array<{ date: string }> | null;
    };
    const rawEntry = Array.isArray(b.entry) ? b.entry[0] : b.entry;
    const entryDate = rawEntry?.date ?? "";
    if (!entryDate) continue;

    const val =
      typeof row.value === "number" && row.value >= 1 && row.value <= 5
        ? row.value
        : 3;

    const list = pointsByTrait.get(entityId) ?? [];
    list.push({
      blockId: b.id,
      entryDate,
      value: val,
      text: (b.plain_text ?? b.content?.text ?? b.content?.caption ?? "").trim(),
      sentiment: b.sentiment ?? null,
      tags: [],
    });
    pointsByTrait.set(entityId, list);
  }

  return traits.map((entity) => {
    const pts = (pointsByTrait.get(entity.id) ?? []).sort((a, b) =>
      a.entryDate.localeCompare(b.entryDate)
    );
    return {
      entity,
      points: pts,
      firstValue: pts.length > 0 ? pts[0]!.value : null,
      latestValue: pts.length > 0 ? pts[pts.length - 1]!.value : null,
    };
  });
}

export async function getGrowthTraitDetail(
  slug: string
): Promise<GrowthTraitDetail | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: entity, error: entErr } = await supabase
    .from("entities")
    .select("*")
    .eq("user_id", user.id)
    .eq("type", "trait")
    .eq("slug", slug)
    .maybeSingle<Entity>();

  if (entErr) throw new Error(entErr.message);
  if (!entity) return null;

  const { data: links, error: linksErr } = await supabase
    .from("block_entities")
    .select("block_id, value")
    .eq("user_id", user.id)
    .eq("entity_id", entity.id);

  if (linksErr) throw new Error(linksErr.message);

  const valueByBlock = new Map<string, number>();
  const blockIds: string[] = [];
  for (const l of links ?? []) {
    const bId = l.block_id as string;
    blockIds.push(bId);
    valueByBlock.set(
      bId,
      typeof l.value === "number" && l.value >= 1 && l.value <= 5 ? l.value : 3
    );
  }

  if (blockIds.length === 0) {
    return { entity, points: [], firstValue: null, latestValue: null };
  }

  const [blocksRes, allTagsRes] = await Promise.all([
    supabase
      .from("blocks")
      .select("id, plain_text, content, sentiment, entry:entries(date)")
      .in("id", blockIds)
      .eq("user_id", user.id),
    supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", blockIds)
      .eq("user_id", user.id),
  ]);

  if (blocksRes.error) throw new Error(blocksRes.error.message);
  if (allTagsRes.error) throw new Error(allTagsRes.error.message);

  const tagsByBlockId = new Map<string, Entity[]>();
  for (const row of allTagsRes.data ?? []) {
    const rawEnt = Array.isArray(row.entity) ? row.entity[0] : row.entity;
    if (!rawEnt) continue;
    const list = tagsByBlockId.get(row.block_id) ?? [];
    list.push(rawEnt as Entity);
    tagsByBlockId.set(row.block_id, list);
  }

  const points: GrowthPoint[] = [];
  for (const row of blocksRes.data ?? []) {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;
    const content = (row.content ?? {}) as { text?: string; caption?: string };
    points.push({
      blockId: row.id,
      entryDate,
      value: valueByBlock.get(row.id) ?? 3,
      text: (row.plain_text ?? content.text ?? content.caption ?? "").trim(),
      sentiment: (row.sentiment as Sentiment | null) ?? null,
      tags: tagsByBlockId.get(row.id) ?? [],
    });
  }

  points.sort((a, b) => a.entryDate.localeCompare(b.entryDate));

  return {
    entity,
    points,
    firstValue: points.length > 0 ? points[0]!.value : null,
    latestValue: points.length > 0 ? points[points.length - 1]!.value : null,
  };
}

export async function listUnratedBlocks(
  limit = 60
): Promise<ReviewBlockItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: blockRows, error: blockErr } = await supabase
    .from("blocks")
    .select("id, plain_text, content, sentiment, created_at, entry:entries(date)")
    .eq("user_id", user.id)
    .is("importance", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (blockErr) throw new Error(blockErr.message);

  const candidateIds = (blockRows ?? []).map((b) => b.id as string);
  if (candidateIds.length === 0) return [];

  const [tagsRes, mediaRes] = await Promise.all([
    supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", candidateIds)
      .eq("user_id", user.id),
    supabase
      .from("media")
      .select("*")
      .in("block_id", candidateIds)
      .eq("user_id", user.id)
      .returns<MediaItem[]>(),
  ]);

  if (tagsRes.error) throw new Error(tagsRes.error.message);
  if (mediaRes.error) throw new Error(mediaRes.error.message);

  const tagsByBlockId = new Map<string, Entity[]>();
  for (const row of tagsRes.data ?? []) {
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

  const items: ReviewBlockItem[] = [];
  for (const row of blockRows ?? []) {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;
    const content = (row.content ?? {}) as { text?: string; caption?: string; alt?: string };
    const text = (row.plain_text ?? content.text ?? content.caption ?? "").trim();
    const media = (mediaByBlockId.get(row.id) ?? []).map((m) => ({
      ...m,
      entryDate,
      caption: content.caption ?? null,
      alt: content.alt ?? null,
    }));

    if (!text && media.length === 0) continue;

    items.push({
      blockId: row.id,
      entryDate,
      text,
      sentiment: (row.sentiment as Sentiment | null) ?? null,
      tags: tagsByBlockId.get(row.id) ?? [],
      media,
    });
  }

  return items;
}

export async function listTurningPoints(): Promise<TurningPointItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: blockRows, error: blockErr } = await supabase
    .from("blocks")
    .select("id, plain_text, content, sentiment, importance, entry:entries(date)")
    .eq("user_id", user.id)
    .gte("importance", 8);

  if (blockErr) throw new Error(blockErr.message);
  if (!blockRows || blockRows.length === 0) return [];

  const blockIds = blockRows.map((b) => b.id as string);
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
      .returns<MediaItem[]>(),
  ]);

  if (tagsRes.error) throw new Error(tagsRes.error.message);
  if (mediaRes.error) throw new Error(mediaRes.error.message);

  const tagsByBlockId = new Map<string, Entity[]>();
  for (const row of tagsRes.data ?? []) {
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

  const items: TurningPointItem[] = [];
  for (const row of blockRows) {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    if (!entryDate) continue;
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

    items.push({
      blockId: row.id,
      entryDate,
      year: Number(entryDate.slice(0, 4)),
      text,
      importance: Number(row.importance ?? 8),
      sentiment: (row.sentiment as Sentiment | null) ?? null,
      tags,
      media,
    });
  }

  items.sort((a, b) => a.entryDate.localeCompare(b.entryDate));
  return items;
}

export async function getBlockRipple(
  rootBlockId: string
): Promise<RippleGraphData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { rootBlockId, nodes: [], edges: [] };
  }

  let rawEdges: Array<{
    from_block: string;
    to_block: string;
    kind: BlockLinkKind;
    depth: number;
  }> = [];

  const { data: rpcRows, error: rpcErr } = await supabase.rpc(
    "get_block_ripple",
    { root_block_id: rootBlockId, max_depth: 5 }
  );

  if (!rpcErr && Array.isArray(rpcRows)) {
    rawEdges = rpcRows as typeof rawEdges;
  } else {
    // Fallback BFS up to depth 5 if 002_phase4_ripple.sql hasn't been applied yet
    const { data: allLinks } = await supabase
      .from("block_links")
      .select("from_block, to_block, kind")
      .eq("user_id", user.id);

    const visited = new Set<string>([rootBlockId]);
    let frontier = [rootBlockId];

    for (let depth = 1; depth <= 5 && frontier.length > 0; depth++) {
      const nextFrontier: string[] = [];
      for (const cur of frontier) {
        for (const l of allLinks ?? []) {
          const from = l.from_block as string;
          const to = l.to_block as string;
          const kind = (l.kind as BlockLinkKind) || "led_to";
          if (from === cur || to === cur) {
            rawEdges.push({ from_block: from, to_block: to, kind, depth });
            const neighbor = from === cur ? to : from;
            if (!visited.has(neighbor)) {
              visited.add(neighbor);
              nextFrontier.push(neighbor);
            }
          }
        }
      }
      frontier = nextFrontier;
    }
  }

  const depthByNode = new Map<string, number>([[rootBlockId, 0]]);
  const edges: RippleEdge[] = [];
  const edgeKeys = new Set<string>();

  for (const e of rawEdges) {
    const key = `${e.from_block}:${e.to_block}`;
    if (!edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push({
        fromBlock: e.from_block,
        toBlock: e.to_block,
        kind: e.kind || "led_to",
      });
    }
    if (!depthByNode.has(e.from_block)) {
      depthByNode.set(e.from_block, e.depth);
    } else {
      depthByNode.set(
        e.from_block,
        Math.min(depthByNode.get(e.from_block)!, e.depth)
      );
    }
    if (!depthByNode.has(e.to_block)) {
      depthByNode.set(e.to_block, e.depth);
    } else {
      depthByNode.set(
        e.to_block,
        Math.min(depthByNode.get(e.to_block)!, e.depth)
      );
    }
  }

  const nodeIds = Array.from(depthByNode.keys());
  const { data: blockRows, error: blocksErr } = await supabase
    .from("blocks")
    .select("id, plain_text, content, importance, entry:entries(date)")
    .in("id", nodeIds)
    .eq("user_id", user.id);

  if (blocksErr) throw new Error(blocksErr.message);

  const nodes: RippleNode[] = (blockRows ?? []).map((row) => {
    const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
    const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
    const content = (row.content ?? {}) as { text?: string; caption?: string };
    return {
      blockId: row.id,
      entryDate,
      text: (row.plain_text ?? content.text ?? content.caption ?? "").trim(),
      importance: typeof row.importance === "number" ? row.importance : null,
      depth: depthByNode.get(row.id) ?? 1,
    };
  });

  nodes.sort((a, b) => a.depth - b.depth || a.entryDate.localeCompare(b.entryDate));
  return { rootBlockId, nodes, edges };
}

export async function getHomeData(todayDate: string): Promise<HomeData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      todayDate,
      hasTodayContent: false,
      onThisDay: [],
      recentMoments: [],
      heatmapDays: [],
      counts: { people: 0, books: 0, themes: 0, growth: 0, unrated: 0 },
    };
  }

  const mmDd = todayDate.slice(5); // MM-DD
  const [y, m, d] = todayDate.split("-").map(Number) as [number, number, number];
  const startDt = new Date(Date.UTC(y, m - 1, d - 364));
  const yearStart = `${startDt.getUTCFullYear()}-${String(
    startDt.getUTCMonth() + 1
  ).padStart(2, "0")}-${String(startDt.getUTCDate()).padStart(2, "0")}`;

  const [entriesRes, entitiesRes, unratedRes] = await Promise.all([
    supabase
      .from("entries")
      .select("id, date")
      .eq("user_id", user.id)
      .order("date", { ascending: false }),
    supabase
      .from("entities")
      .select("id, type")
      .eq("user_id", user.id),
    supabase
      .from("blocks")
      .select("id, plain_text")
      .eq("user_id", user.id)
      .is("importance", null),
  ]);

  if (entriesRes.error) throw new Error(entriesRes.error.message);
  if (entitiesRes.error) throw new Error(entitiesRes.error.message);
  if (unratedRes.error) throw new Error(unratedRes.error.message);

  const allEntries = (entriesRes.data ?? []) as Array<{ id: string; date: string }>;
  const todayEntry = allEntries.find((e) => e.date === todayDate) ?? null;
  const onThisDayEntries = allEntries.filter(
    (e) => e.date < todayDate && e.date.slice(5) === mmDd
  );
  const yearEntries = allEntries.filter(
    (e) => e.date >= yearStart && e.date <= todayDate
  );

  // Check today's content + heatmap block counts
  const yearEntryIds = yearEntries.map((e) => e.id);
  const entryDateById = new Map(allEntries.map((e) => [e.id, e.date]));
  const countsByDate = new Map<string, number>();
  let hasTodayContent = false;

  if (yearEntryIds.length > 0) {
    const { data: yearBlocks, error: ybErr } = await supabase
      .from("blocks")
      .select("id, entry_id, plain_text, content")
      .in("entry_id", yearEntryIds)
      .eq("user_id", user.id);

    if (ybErr) throw new Error(ybErr.message);

    for (const b of yearBlocks ?? []) {
      const dt = entryDateById.get(b.entry_id as string);
      if (!dt) continue;
      const text = (
        (b.plain_text as string | null) ??
        ((b.content as { text?: string } | null)?.text ?? "")
      ).trim();
      const isPhoto =
        (b.content as { type?: string } | null)?.type === "photoBlock";
      if (!text && !isPhoto) continue;
      countsByDate.set(dt, (countsByDate.get(dt) ?? 0) + 1);
      if (todayEntry && b.entry_id === todayEntry.id) {
        hasTodayContent = true;
      }
    }
  }

  const heatmapDays: Array<{ date: string; count: number }> = [];
  for (let offset = 364; offset >= 0; offset--) {
    const cur = new Date(Date.UTC(y, m - 1, d - offset));
    const ds = `${cur.getUTCFullYear()}-${String(
      cur.getUTCMonth() + 1
    ).padStart(2, "0")}-${String(cur.getUTCDate()).padStart(2, "0")}`;
    heatmapDays.push({ date: ds, count: countsByDate.get(ds) ?? 0 });
  }

  // Build On This Day moments
  const onThisDay: ThemeMoment[] = [];
  if (onThisDayEntries.length > 0) {
    const otdIds = onThisDayEntries.map((e) => e.id);
    const { data: otdBlocks } = await supabase
      .from("blocks")
      .select(
        "id, entry_id, position, plain_text, content, sentiment, importance"
      )
      .in("entry_id", otdIds)
      .eq("user_id", user.id)
      .order("position", { ascending: true });

    const otdBlockIds = (otdBlocks ?? []).map((b) => b.id as string);
    const [otdTagsRes, otdMediaRes] =
      otdBlockIds.length > 0
        ? await Promise.all([
            supabase
              .from("block_entities")
              .select("block_id, entity:entities(*)")
              .in("block_id", otdBlockIds)
              .eq("user_id", user.id),
            supabase
              .from("media")
              .select("*")
              .in("block_id", otdBlockIds)
              .eq("user_id", user.id)
              .returns<MediaItem[]>(),
          ])
        : [{ data: [] }, { data: [] }];

    const otdTagsMap = new Map<string, Entity[]>();
    for (const row of otdTagsRes.data ?? []) {
      const rawEnt = Array.isArray(row.entity) ? row.entity[0] : row.entity;
      if (!rawEnt) continue;
      const list = otdTagsMap.get(row.block_id) ?? [];
      list.push(rawEnt as Entity);
      otdTagsMap.set(row.block_id, list);
    }

    const signedOtdMedia = await signMediaUrls(
      supabase,
      (otdMediaRes.data as MediaItem[]) ?? []
    );
    const otdMediaMap = new Map<string, MediaItem[]>();
    for (const pm of signedOtdMedia) {
      if (!pm.block_id) continue;
      const list = otdMediaMap.get(pm.block_id) ?? [];
      list.push(pm);
      otdMediaMap.set(pm.block_id, list);
    }

    // One representative card per past year (first block with text or photo)
    const blocksByEntry = new Map<string, typeof otdBlocks>();
    for (const b of otdBlocks ?? []) {
      const list = blocksByEntry.get(b.entry_id as string) ?? [];
      list.push(b);
      blocksByEntry.set(b.entry_id as string, list);
    }

    for (const entry of onThisDayEntries) {
      const eBlocks = blocksByEntry.get(entry.id) ?? [];
      const firstRich =
        eBlocks.find(
          (b) =>
            (b.plain_text ?? "").trim().length > 0 ||
            (otdMediaMap.get(b.id)?.length ?? 0) > 0
        ) ?? null;
      if (!firstRich) continue;

      const content = (firstRich.content ?? {}) as {
        text?: string;
        caption?: string;
        alt?: string;
      };
      const entryMedia = eBlocks.flatMap((b) => otdMediaMap.get(b.id) ?? []);
      const tags = otdTagsMap.get(firstRich.id) ?? [];

      onThisDay.push({
        blockId: firstRich.id,
        entryDate: entry.date,
        year: Number(entry.date.slice(0, 4)),
        text: (
          firstRich.plain_text ??
          content.text ??
          content.caption ??
          ""
        ).trim(),
        sentiment: (firstRich.sentiment as Sentiment | null) ?? null,
        importance:
          typeof firstRich.importance === "number" ? firstRich.importance : null,
        tags,
        media: entryMedia.slice(0, 1).map((pm) => ({
          ...pm,
          entryDate: entry.date,
          caption: content.caption ?? null,
          alt: content.alt ?? null,
          tags,
        })),
      });
    }
  }

  // Recent moments: prioritize importance >= 6 or trait-tagged blocks, fallback to recent
  const { data: recentRaw } = await supabase
    .from("blocks")
    .select(
      "id, plain_text, content, sentiment, importance, created_at, entry:entries(date)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(24);

  const recentCandidates = (recentRaw ?? []).filter((b) => {
    const t = ((b.plain_text as string | null) ?? "").trim();
    return t.length > 0;
  });

  const prioritized = [
    ...recentCandidates.filter((b) => ((b.importance as number | null) ?? 0) >= 6),
    ...recentCandidates.filter((b) => ((b.importance as number | null) ?? 0) < 6),
  ].slice(0, 3);

  const recentIds = prioritized.map((b) => b.id as string);
  const recentTagsMap = new Map<string, Entity[]>();
  if (recentIds.length > 0) {
    const { data: rTags } = await supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", recentIds)
      .eq("user_id", user.id);

    for (const row of rTags ?? []) {
      const rawEnt = Array.isArray(row.entity) ? row.entity[0] : row.entity;
      if (!rawEnt) continue;
      const list = recentTagsMap.get(row.block_id) ?? [];
      list.push(rawEnt as Entity);
      recentTagsMap.set(row.block_id, list);
    }
  }

  const recentMoments: ThemeMoment[] = prioritized
    .map((row): ThemeMoment | null => {
      const rawEntry = Array.isArray(row.entry) ? row.entry[0] : row.entry;
      const entryDate = (rawEntry as { date?: string } | null)?.date ?? "";
      if (!entryDate) return null;
      return {
        blockId: row.id as string,
        entryDate,
        year: Number(entryDate.slice(0, 4)),
        text: ((row.plain_text as string | null) ?? "").trim(),
        sentiment: (row.sentiment as Sentiment | null) ?? null,
        importance:
          typeof row.importance === "number" ? row.importance : null,
        tags: recentTagsMap.get(row.id as string) ?? [],
        media: [] as MediaItem[],
      };
    })
    .filter((m): m is ThemeMoment => m !== null);

  const allEnts = entitiesRes.data ?? [];
  const counts = {
    people: allEnts.filter((e) => e.type === "person").length,
    books: allEnts.filter((e) => e.type === "book").length,
    themes: allEnts.filter((e) => e.type === "theme").length,
    growth: allEnts.filter((e) => e.type === "trait").length,
    unrated: (unratedRes.data ?? []).filter(
      (b) => ((b.plain_text as string | null) ?? "").trim().length > 0
    ).length,
  };

  return {
    todayDate,
    hasTodayContent,
    onThisDay,
    recentMoments,
    heatmapDays,
    counts,
  };
}

export async function getExportBundle(): Promise<ExportBundle> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const [entriesRes, blocksRes, entitiesRes, beRes, linksRes, mediaRes] =
    await Promise.all([
      supabase
        .from("entries")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: true })
        .returns<Entry[]>(),
      supabase
        .from("blocks")
        .select("*")
        .eq("user_id", user.id)
        .order("position", { ascending: true })
        .returns<Block[]>(),
      supabase
        .from("entities")
        .select("*")
        .eq("user_id", user.id)
        .order("type", { ascending: true })
        .order("name", { ascending: true })
        .returns<Entity[]>(),
      supabase
        .from("block_entities")
        .select("block_id, entity_id, relation, value")
        .eq("user_id", user.id),
      supabase
        .from("block_links")
        .select("from_block, to_block, kind")
        .eq("user_id", user.id),
      supabase
        .from("media")
        .select("*")
        .eq("user_id", user.id)
        .returns<MediaItem[]>(),
    ]);

  if (entriesRes.error) throw new Error(entriesRes.error.message);
  if (blocksRes.error) throw new Error(blocksRes.error.message);
  if (entitiesRes.error) throw new Error(entitiesRes.error.message);
  if (beRes.error) throw new Error(beRes.error.message);
  if (linksRes.error) throw new Error(linksRes.error.message);
  if (mediaRes.error) throw new Error(mediaRes.error.message);

  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    entries: entriesRes.data ?? [],
    blocks: blocksRes.data ?? [],
    entities: entitiesRes.data ?? [],
    block_entities: (beRes.data ?? []) as ExportBundle["block_entities"],
    block_links: (linksRes.data ?? []) as ExportBundle["block_links"],
    media: mediaRes.data ?? [],
  };
}
