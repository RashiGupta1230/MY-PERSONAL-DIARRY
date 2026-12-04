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
  caption?: string;
  alt?: string;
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

export interface MediaItem {
  id: string;
  user_id: string;
  block_id: string | null;
  type: "photo" | "audio";
  storage_path: string;
  taken_at: string | null;
  width: number | null;
  height: number | null;
  signedUrl?: string;
  caption?: string | null;
  alt?: string | null;
  entryDate?: string;
  tags?: Entity[];
}

export interface BlockEntityTag {
  entity: Entity;
  relation: BlockRelation | null;
  value: number | null;
}

export interface BlockWithTags extends Block {
  tags: BlockEntityTag[];
  media: MediaItem[];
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
  thumbnail: MediaItem | null;
}

export interface ThemeSummary {
  entity: Entity;
  momentCount: number;
  minYear: number | null;
  maxYear: number | null;
}

export interface ThemeMoment {
  blockId: string;
  entryDate: string;
  year: number;
  text: string;
  sentiment: Sentiment | null;
  importance: number | null;
  tags: Entity[];
  media: MediaItem[];
}

export interface SearchBlockResult {
  blockId: string;
  entryDate: string;
  text: string;
  tags: Entity[];
}

export interface SearchResults {
  blocks: SearchBlockResult[];
  entities: Entity[];
}

export interface PersonStatusMarker {
  label: string;
  date: string;
}

export interface PersonMeta {
  how_we_met?: string;
  birthday?: string;
  pinned_note?: string;
  avatar_path?: string;
  status_markers?: PersonStatusMarker[];
}

export interface BookMeta {
  author?: string;
  open_library_key?: string;
  cover_url?: string;
  read_date?: string;
}

export interface PersonSummary {
  entity: Entity;
  meta: PersonMeta;
  avatarUrl: string | null;
  momentCount: number;
  currentStatus: string | null;
}

export interface PersonDetail {
  entity: Entity;
  meta: PersonMeta;
  avatarUrl: string | null;
  firstMentioned: string | null;
  stats: {
    moments: number;
    good: number;
    neutral: number;
    hard: number;
    conflict: number;
    important: number;
  };
  monthlyCounts: Array<{ month: string; count: number }>;
  moments: ThemeMoment[];
  photos: MediaItem[];
}

export type BookChainStage = 1 | 2 | 3 | 4;

export interface BookMoment extends ThemeMoment {
  relation: BlockRelation | null;
  stage: BookChainStage;
  isQuote: boolean;
}

export interface BookSummary {
  entity: Entity;
  meta: BookMeta;
  momentCount: number;
}

export interface BookDetail {
  entity: Entity;
  meta: BookMeta;
  moments: BookMoment[];
}

export interface OpenLibraryCandidate {
  title: string;
  author: string;
  openLibraryKey: string;
  coverUrl: string | null;
  firstPublishYear: number | null;
}

export type BlockLinkKind = "led_to" | "caused_by";

export interface GrowthPoint {
  blockId: string;
  entryDate: string;
  value: number; // 1-5
  text: string;
  sentiment: Sentiment | null;
  tags: Entity[];
}

export interface GrowthTraitSummary {
  entity: Entity;
  points: GrowthPoint[];
  firstValue: number | null;
  latestValue: number | null;
}

export interface GrowthTraitDetail {
  entity: Entity;
  points: GrowthPoint[];
  firstValue: number | null;
  latestValue: number | null;
}

export interface ReviewBlockItem {
  blockId: string;
  entryDate: string;
  text: string;
  sentiment: Sentiment | null;
  tags: Entity[];
  media: MediaItem[];
}

export interface TurningPointItem {
  blockId: string;
  entryDate: string;
  year: number;
  text: string;
  importance: number;
  sentiment: Sentiment | null;
  tags: Entity[];
  media: MediaItem[];
}

export interface RippleNode {
  blockId: string;
  entryDate: string;
  text: string;
  importance: number | null;
  depth: number;
}

export interface RippleEdge {
  fromBlock: string;
  toBlock: string;
  kind: BlockLinkKind;
}

export interface RippleGraphData {
  rootBlockId: string;
  nodes: RippleNode[];
  edges: RippleEdge[];
}

export interface HomeData {
  todayDate: string;
  hasTodayContent: boolean;
  onThisDay: ThemeMoment[];
  recentMoments: ThemeMoment[];
  heatmapDays: Array<{ date: string; count: number }>;
  counts: {
    people: number;
    books: number;
    themes: number;
    growth: number;
    unrated: number;
  };
}

export interface ExportBundle {
  exportedAt: string;
  version: 1;
  entries: Entry[];
  blocks: Block[];
  entities: Entity[];
  block_entities: Array<{
    block_id: string;
    entity_id: string;
    relation: BlockRelation | null;
    value: number | null;
  }>;
  block_links: Array<{
    from_block: string;
    to_block: string;
    kind: BlockLinkKind;
  }>;
  media: MediaItem[];
}
