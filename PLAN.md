# PLAN.md: Life Journal App

## 1. Product summary

A private, single-user, desktop-web journal. Entries are written in a block editor. Each block (paragraph/photo/quote) is tagged individually, not the whole day. Tags create themes, people, books, and growth traits. Views are queries over tagged blocks: Home, Journal, Themes (career story), People, Books, Growth, Turning Points.

Not in scope: mobile layout, PWA, social features, AI auto-tagging, streaks.

## 2. Stack (fixed, don't substitute)

- **Framework**: Next.js (App Router) + TypeScript (`strict`) + Tailwind CSS
- **Backend**: Supabase — Auth (email + password), Postgres, Storage
- **Editor**: TipTap
- **Charts & sketchy visuals**: `roughjs` (`rough.js`) on SVG (no Recharts)
- **Motion**: Framer Motion (`prefers-reduced-motion` respected)
- **Icons**: Lucide only for small utility icons (search, close, arrows, menu)
- **Photos**: `browser-image-compression`, `exifr`
- **Export**: ZIP archive (one `.md` per day with tag frontmatter + full `.json` backup)
- **Fonts via `next/font/google`**:
  - `Newsreader` — serif for headings, body, and UI (use `tabular-nums` for tiny counts)
  - `Caveat` — handwritten accents for dates and paper tag labels only
- **Architecture**: Server Components for reads, Server Actions for writes

## 3. Rules for the agent

1. Build one phase at a time. Stop at the end of each phase and wait for approval.
2. Reference entities by ID, never by name.
3. Tag at block level, not text range.
4. All DB access goes through `/lib/queries.ts` and `/lib/actions.ts`. No inline queries in components.
5. Every table has `user_id` and an RLS policy. No exceptions.
6. Use CSS variables from section 5 for all colors. No hardcoded hex in components.
7. No streak counters, no gamification text.
8. Every list view needs an empty state with one guiding line in the warm personal voice.
9. Autosave with debounce (800 ms) plus a local draft copy (`localStorage`). Show `"Writing it down…"` / `"Saved."` state.
10. Follow section 5B for all UI decisions; ask the user before inventing any UI not described there.

## 4. Database (Supabase migration `001_init.sql`)

```sql
create extension if not exists "pgcrypto";

create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  created_at timestamptz default now(),
  unique (user_id, date)
);

create table blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  entry_id uuid not null references entries on delete cascade,
  position int not null,
  content jsonb not null,
  plain_text text generated always as (content->>'text') stored,
  sentiment text check (sentiment in ('good','neutral','hard','conflict')),
  importance smallint check (importance between 1 and 10),
  created_at timestamptz default now()
);

create table entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('theme','person','book','trait','goal')),
  name text not null,
  slug text not null,
  color text,
  meta jsonb default '{}',
  unique (user_id, type, slug)
);

create table block_entities (
  block_id uuid references blocks on delete cascade,
  entity_id uuid references entities on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  relation text check (relation in ('applied','contradicted','inspired')),
  value smallint,
  primary key (block_id, entity_id)
);

create table block_links (
  from_block uuid references blocks on delete cascade,
  to_block uuid references blocks on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  kind text check (kind in ('led_to','caused_by')),
  primary key (from_block, to_block)
);

create table media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  block_id uuid references blocks on delete cascade,
  type text check (type in ('photo','audio')),
  storage_path text not null,
  taken_at timestamptz,
  width int,
  height int
);

-- Indexes
create index on entries (user_id, date);
create index on blocks (entry_id, position);
create index on block_entities (entity_id);
create index on blocks using gin (to_tsvector('english', plain_text));

-- RLS (repeat for every table)
alter table entries enable row level security;
create policy "own rows" on entries for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table blocks enable row level security;
create policy "own rows" on blocks for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table entities enable row level security;
create policy "own rows" on entities for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table block_entities enable row level security;
create policy "own rows" on block_entities for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table block_links enable row level security;
create policy "own rows" on block_links for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table media enable row level security;
create policy "own rows" on media for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
```

**Storage**: Private bucket `journal-media`, paths `{user_id}/{block_id}/{file}` (and `{user_id}/avatars/{entity_id}/{file}` for person avatars in Phase 3), RLS policy limiting access to the owner's folder (`(storage.foldername(name))[1] = auth.uid()::text`), served via signed URLs.

**Entity `meta` conventions** (stored in `entities.meta`, no extra tables):
- `person`: `{ how_we_met?: string, birthday?: string, pinned_note?: string, avatar_path?: string, status_markers?: Array<{ label: string, date: string }> }`
- `book`: `{ author?: string, open_library_key?: string, cover_url?: string, read_date?: string }`

## 5. Design System (final)

Mood: warm paper scrapbook with a dusty indigo accent. It should feel like an old notebook, not an app.

```css
:root {
  --paper: #F6F0E4;          /* page background, cream */
  --paper-2: #FBF7EE;        /* cards / tilted pages */
  --ink: #2A2622;            /* body text */
  --muted: #8B8174;
  --accent: #5B6BA8;         /* dusty indigo */
  --accent-soft: #DDE1F0;
  --tape: rgba(91,107,168,.25);
  --radius: 6px;             /* paper corners, small, not pill-round */
  --shadow: 0 1px 1px rgba(42,38,34,.06), 0 6px 18px rgba(42,38,34,.08);
  --night: #1B1F3B;          /* Turning Points background */
  --night-ink: #ECE8F5;
  --tag-bg: #EFE6CF;         /* paper tag */
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --paper: #1E1B18;
    --paper-2: #27231F;
    --ink: #EDE6DA;
    --muted: #9A9186;
    --accent: #8C9AD6;
    --accent-soft: #2B3050;
    --tag-bg: #332D24;
  }
}

:root[data-theme="dark"] {
  --paper: #1E1B18;
  --paper-2: #27231F;
  --ink: #EDE6DA;
  --muted: #9A9186;
  --accent: #8C9AD6;
  --accent-soft: #2B3050;
  --tag-bg: #332D24;
}
```

- **Theme**: Follows system setting automatically (`prefers-color-scheme`), with a `System / Light / Dark` override available in `/settings`.
- **Fonts (`next/font/google`)**:
  - `Newsreader` for headings, body (`17–18px`, `line-height: 1.7`), and UI.
  - `Caveat` used only for dates and paper tag labels (and photo captions).
  - No sans-serif anywhere; tiny UI counts use `Newsreader` with `tabular-nums`.
- **Spacing & shape**: 8px spacing scale, `6px` paper radius (`--radius`), soft shadows (`--shadow`), no hard borders.
- **Texture & scrapbook details**:
  - Faint paper-grain background via inline SVG noise at 3–4% opacity (never an image file).
  - Cards use `--paper-2`, `6px` radius, soft shadow, no borders.
  - Deterministic card tilt from ID: `rotate(((hash(id) % 7) - 3) * 0.4deg)` (stays within `±1.2°`; straightens to `0°` when expanded to read).
  - Tape: small translucent `--tape` rectangle at two top corners of photos (CSS pseudo-element, rotated `±4°`).
- **Motion (gentle)**: 150–250ms `ease-out` fades, `2px` hover lift on cards, slight paper-turn on page change (`12px` horizontal slide + fade, not a 3D flip). Respect `prefers-reduced-motion`.
- **Voice (all small text)**: Warm and personal, like a note to yourself:
  - Empty day: `"Nothing here yet. Whatever happens today, it'll be waiting here next year."`
  - Empty person page: `"You haven't written about them yet."`
  - Saved / Saving: `"Saved."` / `"Writing it down…"`
  - Delete confirm: `"Tear this page out?"`
  - Delete undo toast: `"Page torn out. Undo"`

## 5B. UI/UX Specification (final)

### Global layout (desktop, min width 1100px)

```
┌──────────────────────────────────────────────────────────┐
│  Home  Journal  Themes  People  Books  Growth  Turning ● │  ← top tab bar
├──────────────────────────────────────────────────────────┤
│                                                          │
│                  page content (max 1100px)               │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

- **Top tab bar** styled like a book's tabs: each tab is a small paper tab with a rounded top; the active tab matches `--paper` so it looks seamlessly connected to the page below it, while inactive tabs sit slightly darker and lower.
- Right end of tab bar: Search icon (`⌘K`) and a `Settings` link.
- `Turning Points` tab is tinted indigo (`--night` / `--accent-soft`) to hint at the dark page.
- Page padding `48px`, content centered `max-width: 1100px`. Page title in serif `36px`, with a one-line muted subtitle in the warm voice.
- Search is a command palette (`⌘K`): searches blocks, people, books, and themes, grouped by type.

### Core interaction rules

- Every fragment links to its source (`/journal/[date]#block-id`, scrolled and briefly highlighted).
- Tag chips (`PaperTag`) are always clickable and navigate to that entity's page.
- No modals for navigation. Modals only for delete confirmation (`"Tear this page out?"`) and the photo lightbox.
- Hover lift (`translateY(-2px)` + shadow) on cards. Focus rings in `--accent` (keyboard accessible).
- Loading: skeleton blocks in `--paper-2`, never spinners on full pages.
- Delete always asks confirmation, with a 6-second undo toast on block deletes (`"Page torn out. Undo"`).
- Keyboard shortcuts: `⌘K` search · `⌘Enter` new block · `⌘Shift+P` photo · `[` / `]` previous / next day · `g h` home · `g j` journal · `Esc` closes panels.
- Accessibility: contrast ratio ≥ 4.5:1 in both themes, optional alt text field for photos (defaults to caption), `prefers-reduced-motion` disables Framer Motion transitions.

### Screen specs

1. **Journal editor (`/journal/[date]`)**
   - Two columns: writing column `640px`, margin column `220px` to its right.
   - Date at top in `Caveat` `44px`, weekday in small muted serif.
   - Prev/next day arrows by the date, plus a small date picker with dots on days that have entries.
   - Each block displays its tags and notes in the margin, aligned to the block's top. Tags are `PaperTag`s: `--tag-bg`, slight rotation, `Caveat` label, tiny punched hole on the left. Notes are small muted serif with a thin left rule.
   - Typing `#` opens an inline floating autocomplete (existing themes/traits first, then `"Create #newtag"`). `@` does the same for people. `/` opens the block menu (Photo, Quote, Book, Goal).
   - Hover on a block reveals `⋯` in the margin: Sentiment (4 options), Importance (1–10), Link to another entry, Tear out.
   - Photos: `TapedPhoto` scrapbook style (8px white/paper border, subtle tilt, tape on two corners, optional caption in `Caveat` underneath). Drag-drop or paste anywhere in the editor; blur-up placeholder; click opens `Lightbox` with arrow-key navigation.
   - Empty day placeholder: `"Nothing here yet. Whatever happens today, it'll be waiting here next year."`
   - Save state at bottom of the margin: `"Writing it down…"` → `"Saved."`

2. **Home (`/`)**
   - Two-column desktop grid: left `2/3`, right `1/3`, `32px` gap. Five blocks only:
     1. Date header in `Caveat` + `"Write today's page"` / `"Continue today's page"` button (indigo, paper-edge shadow).
     2. `On this day`: tilted paper cards from past years, each with a taped photo thumbnail if present. Empty: `"Nothing here yet. This is where today will show up next year."`
     3. `Recent moments`: three tilted cards (recent growth/turning-point moments).
     4. `Year at a glance` heatmap: `12px` squares, `3px` gap, 5 intensity levels of `--accent`, tooltip with date and block count. Zero streak text.
     5. `Jump to`: small paper tags with counts (People, Books, Themes, Growth, Review).

3. **Journal list (`/journal`)**
   - Entries grouped by month (`Caveat` month headings). Each entry as a small paper card with date, first line, tag labels, and photo thumbnail on the right.
   - List / calendar month-grid toggle at top right, plus `"Add past entry"` / `"Import old notes"` action.

4. **Themes index (`/themes`) & Theme page (`/themes/[slug]`)**
   - `/themes`: Scrapbook index of theme `PaperCard`s showing theme name, moment count, date span (e.g., `2019 → 2026`), and a `"New theme"` button.
   - `/themes/[slug]`: Big serif header with `"34 moments · 2019 → 2026"`. Sticky year markers in `Caveat`. Beneath each year, tilted paper cards in a gentle two-column staggered layout (no vertical line): date, 3-line clamped text (expands & straightens to `0°` on `"read more"`), taped photo, other tags, `"read the whole page"` link. Filter bar: year range, sentiment, turning points only.

5. **People (`/people` & `/people/[id]`)**
   - `/people`: Scrapbook list/grid of people with avatar/initial, status tag, and moment count.
   - `/people/[id]`:
     - Header: round photo avatar with a `PaperClip` SVG clipped to its top edge (falls back to initial in entity color), name in big serif, editable status on a `PaperTag`.
     - Metadata strip: editable `How we met`, `Birthday`, and a short `Pinned note`.
     - Stat row: four `StatSlip` paper slips (`moments`, `good`, `conflict`, `important`).
     - Monthly interaction `RoughSparkline` (rendered with `roughjs`).
     - Journey stepper (`Met → Friends → …`) drawn as a hand-drawn dotted path with dated markers.
     - Tabs: `Timeline` (tilted cards) / `Photos` (masonry `PhotoGrid`) / `Conversations` (`importance >= 6`).

6. **Books (`/books` & `/books/[id]`)**
   - `/books`: Wooden bookshelf (CSS-drawn warm wood plank with inset shadow), covers standing upright with slight tilt and varied heights (~8 books per shelf, hover pulls book forward `6px`). Covers fetched via Open Library API.
   - `/books/[id]`: Cover left, title/author/read date right. Below: Influence chain as a horizontal row of paper cards (`Quote → Idea → Action → Outcome`) joined by hand-drawn arrows labelled `Applied` / `Contradicted` / `Inspired by`. Click any card to open its source entry.

7. **Growth (`/growth` & `/growth/[slug]`)**
   - `/growth`: Index of tracked `#Growth:<trait>` traits with latest level and sparkline.
   - `/growth/[slug]`: Header `"Started at 1, now at 4."` in warm voice. `RoughChart` rendered with `roughjs` on SVG (wobbly axes, sketchy line, clickable filled dots opening a side paper slip with entry text and date). Below: chronological evidence list as tilted cards.

8. **Turning Points (`/turning-points`)**
   - Always `--night` background and `--night-ink` text in both light and dark themes (`NightSection`). Big serif headings (`56px`): `"12 moments changed everything."` (live count).
   - Horizontal scroll-snap timeline, large glowing indigo dots sized by importance (`8`, `9`, `10`), years above in `Caveat`.
   - Clicking a dot opens a detail panel: page text in large serif, photos, and `RippleGraph` (radial node graph centered on the selected block, linked blocks around it via recursive CTE depth limit 5, edges labelled `"led to"` / `"caused by"`). Click any node to recenter.

9. **Review (`/review`)**
   - Unrated blocks (`importance is null`), one block at a time on a large tilted `PaperCard`. `ImportanceSlider` (`1–10`), `SentimentPicker` (4 buttons), `"Skip"`. Shortcuts: `←`/`→` skip, `1–9` rate. Progress: `"12 pages left to look at."`

10. **Bulk Import (`/import`)**
    - Big textarea: `"Paste your old notes here."`
    - Splits pasted text by detected date-like lines (falling back to blank-line-separated chunks), shown in a preview list with editable date, text, and `Split` / `Merge` controls. Nothing is saved until `"Add these pages"` is pressed.

11. **Settings (`/settings`)**
    - **Export**: Download a single `.zip` containing one Markdown file per day (with YAML frontmatter listing tags, sentiment, importance) plus a complete `journal-backup.json` (which round-trips cleanly).
    - **Appearance**: Theme override (`System / Light / Dark`).
    - **Starter & Custom Themes**: Rename, create, or delete themes (seeded on first login with `Career`, `Growth`, `Goals`, `Memories`, `Ideas`).
    - **Account**: Signed-in email, password update, sign out.

### Reusable components (`/components`)

`TabBar`, `PageHeader`, `PaperCard` (deterministic tilt), `PaperTag`, `TapedPhoto`, `PaperClip`, `Bookshelf`, `BookCover`, `RoughChart`, `RoughSparkline`, `Heatmap`, `StatSlip`, `EmptyNote`, `CommandPalette`, `EntryEditor`, `MarginColumn`, `BlockMenu`, `SentimentPicker`, `ImportanceSlider`, `RippleGraph`, `NightSection`, `SaveIndicator`, `Skeleton`, `ImportWizard`, `PhotoGrid`, `Lightbox`, `UndoToast`, `ConfirmDialog`.

## 6. Routes

- `/login`
- `/` — Home
- `/journal` — Entry list + calendar view
- `/journal/[date]` — Block editor + margin column
- `/themes` — Scrapbook index of themes
- `/themes/[slug]` — Theme timeline grouped by year
- `/people` — People list
- `/people/[id]` — Person profile, stats, journey, timeline, gallery
- `/books` — Wooden bookshelf
- `/books/[id]` — Book influence chain
- `/growth` — Tracked traits index
- `/growth/[slug]` — Trait rough line chart + evidence
- `/turning-points` — Night section horizontal timeline + ripple view
- `/review` — Unrated-entries review
- `/import` — Bulk paste & split historical notes
- `/settings` — ZIP export (Markdown + JSON), theme override, themes manager, account

## 7. Phases

### Phase 1: Foundation

- **Build**: Next.js + Tailwind + CSS tokens setup (`Newsreader` + `Caveat`), `001_init.sql` Supabase migration (tables, indexes, RLS, `journal-media` bucket), Supabase Auth (`/login`, logout, route protection), one-time starter themes seeding on first login (`Career`, `Growth`, `Goals`, `Memories`, `Ideas`), `TabBar` app shell, `/journal` basic redirect/list stub + `/journal/[date]` two-column (`640px` + `220px` margin) TipTap editor, blocks persisted as rows, debounced 800ms autosave + `localStorage` draft + `"Writing it down…"` / `"Saved."`, `#theme` and `@person` inline autocomplete that creates entities inline and writes `block_entities`, `PaperTag` chips in the margin column, block delete with confirmation & 6-second undo toast.
- **Done when**: I can write a multi-paragraph entry, tag paragraphs, reload, and everything persists. RLS verified by querying as another user (returns nothing).

### Phase 2: Photos, themes, search, bulk import

- **Build**: Photo upload into a block (compress client-side with `browser-image-compression`, read EXIF date via `exifr`, save width/height), photos inherit block tags, `TapedPhoto` + `PhotoGrid` masonry + `Lightbox`. `/themes` scrapbook index + `/themes/[slug]` timeline grouped by `Caveat` year markers with staggered tilted `PaperCard`s and filters. Full-text search (Postgres FTS) in `CommandPalette` (`⌘K`). `"Add past entry"` flow + `/import` bulk paste & split wizard (`ImportWizard`).
- **Done when**: A photo under `@Rahul` appears on his gallery; a theme page shows blocks across multiple years; bulk-imported notes land as dated entries.

### Phase 3: People and Books

- **Build**: `SentimentPicker` per block. `/people` and `/people/[id]`: `PaperClip` avatar upload (`{user_id}/avatars/{entity_id}/{file}`), first mentioned, interaction count, sentiment breakdown (`StatSlip`s), `How we met` / `Birthday` / `Pinned note` fields, manual dated status markers (`met / friends / drifted / reconnected`), tabs (`Timeline / Photos / Conversations`). `/books` wooden `Bookshelf` + `/books/[id]` with Open Library API covers, quote blocks, typed links (`applied / contradicted / inspired`) with the `Book → Idea → Action → Outcome` influence chain.
- **Done when**: Counts and breakdowns match the underlying rows. Nothing is AI-inferred.

### Phase 4: Growth and Turning Points

- **Build**: `#Growth:<trait>` with `1–5` intensity, `roughjs` `RoughChart` per trait (and `RoughSparkline` for people/growth) where every dot links to a side paper slip / its entry. `/review` screen listing unrated blocks to set importance and sentiment. `/turning-points` (`NightSection`) showing blocks with `importance >= 8` on a horizontal scroll-snap timeline. Manual `block_links` (`"led to"` / `"caused by"`) and `RippleGraph` traversing links outward from a selected block (recursive CTE, depth limit 5).
- **Done when**: Clicking a turning point shows everything linked from it.

### Phase 5: Home, Settings & Polish

- **Build**: Home `/` with five blocks only: (1) `Caveat` date header + Write/Continue button, (2) On this day, (3) Year-at-a-glance `Heatmap` (no streak text), (4) Recent moments, (5) Jump tiles with counts — two-column desktop grid. `/settings` with ZIP export (daily `.md` with frontmatter + `journal-backup.json`), `System / Light / Dark` theme override, Starter/Custom themes manager, and Account controls. Apply paper-grain background, gentle page-turn transitions, empty states in the warm voice, and verify token-only styling across every page.
- **Done when**: Every page uses tokens only, passes a visual consistency check, and export round-trips.

## 8. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Data loss on autosave failure | Debounced save (800ms) + `localStorage` draft + visible save state |
| Editor retrofit if tagging is text-range based | Block-level tags in margin column from day 1 |
| Renaming breaks references | IDs everywhere; slugs only for URLs |
| Empty timelines early on | Backfill + bulk `/import` flow in Phase 2 |
| Privacy | Strict RLS on all tables and storage bucket, 2FA in Supabase, regular ZIP exports |
| Photo storage costs and load speed | Client-side compression, signed URLs, lazy loading |
| Tilted cards hurt readability on long text | Tilt stays within `±1.2°` and straightens to `0°` when expanded |
| Textured look feels heavy | Keep grain (3–4%) on background, tape, and tags only; cards stay clean `--paper-2` |

## 9. Prompts to use per phase

**Kickoff**:
> Read `PLAN.md` fully, including sections 5 and 5B. Do Phase 1 only. Follow section 3 rules and section 5B for every UI decision; ask me before inventing any UI not described. Create a task list first, then implement. Stop when Phase 1's "Done when" is satisfied and summarize what you built and what's untested.

**Each next phase**:
> Phase N is approved. Read `PLAN.md` again, implement Phase N only, don't modify earlier phases except to fix bugs. Stop and summarize when done.

**Review prompt after every phase**:
> Review the code you just wrote against `PLAN.md` section 3 rules. List any violations (hardcoded colors, name-based references, inline queries, missing RLS, missing empty states) and fix them.
