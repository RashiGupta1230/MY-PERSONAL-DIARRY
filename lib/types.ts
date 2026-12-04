export type EntityType = "theme" | "person" | "book" | "trait" | "goal";

export type Sentiment = "good" | "neutral" | "hard" | "conflict";

export type BlockRelation = "applied" | "contradicted" | "inspired";

export interface Entity {
  id: string;
  user_id: string;
  type: EntityType;
  name: string;
  slug: string;
  color: string | null;
  meta: Record<string, unknown>;
}

export interface TipTapNodeJSON {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNodeJSON[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export interface BlockContent {
  type: string;
  text: string;
  node: TipTapNodeJSON;
  note?: string;
}

export interface Block {
  id: string;
  user_id: string;
  entry_id: string;
  position: number;
  content: BlockContent;
  plain_text: string | null;
  sentiment: Sentiment | null;
  importance: number | null;
  created_at: string;
}

export interface BlockEntityTag {
  entity: Entity;
  relation: BlockRelation | null;
  value: number | null;
}

export interface BlockWithTags extends Block {
  tags: BlockEntityTag[];
}

export interface Entry {
  id: string;
  user_id: string;
  date: string;
  created_at: string;
}

export interface EntryWithBlocks {
  entry: Entry | null;
  blocks: BlockWithTags[];
}

export interface EntrySummary {
  id: string;
  date: string;
  firstLine: string;
  blockCount: number;
  tags: Entity[];
}
