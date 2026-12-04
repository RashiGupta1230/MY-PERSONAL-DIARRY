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
} from "@/lib/types";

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
  const { data: tagRows, error: tagsError } = await supabase
    .from("block_entities")
    .select("block_id, relation, value, entity:entities(*)")
    .in("block_id", blockIds)
    .eq("user_id", user.id);

  if (tagsError) {
    throw new Error(tagsError.message);
  }

  const tagsByBlockId = new Map<string, BlockEntityTag[]>();
  for (const row of tagRows ?? []) {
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

  const blocksWithTags: BlockWithTags[] = blocks.map((b) => ({
    ...b,
    tags: tagsByBlockId.get(b.id) ?? [],
  }));

  return { entry, blocks: blocksWithTags };
}

export async function listEntries(limit = 50): Promise<EntrySummary[]> {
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
    .select("id, entry_id, position, plain_text")
    .in("entry_id", entryIds)
    .eq("user_id", user.id)
    .order("position", { ascending: true });

  if (blocksError) {
    throw new Error(blocksError.message);
  }

  const blockIds = (blocks ?? []).map((b) => b.id);
  const blockEntitiesMap = new Map<string, Entity[]>();

  if (blockIds.length > 0) {
    const { data: tagRows, error: tagsError } = await supabase
      .from("block_entities")
      .select("block_id, entity:entities(*)")
      .in("block_id", blockIds)
      .eq("user_id", user.id);

    if (tagsError) {
      throw new Error(tagsError.message);
    }

    for (const row of tagRows ?? []) {
      const rawEntity = Array.isArray(row.entity) ? row.entity[0] : row.entity;
      if (!rawEntity) continue;
      const list = blockEntitiesMap.get(row.block_id) ?? [];
      list.push(rawEntity as Entity);
      blockEntitiesMap.set(row.block_id, list);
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

    for (const b of entryBlocks) {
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
