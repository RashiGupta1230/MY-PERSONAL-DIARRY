-- Phase 1: Initial schema, indexes, RLS policies, and storage bucket

create extension if not exists "pgcrypto";

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  created_at timestamptz default now(),
  unique (user_id, date)
);

create table if not exists blocks (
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

create table if not exists entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('theme','person','book','trait','goal')),
  name text not null,
  slug text not null,
  color text,
  meta jsonb default '{}',
  unique (user_id, type, slug)
);

create table if not exists block_entities (
  block_id uuid references blocks on delete cascade,
  entity_id uuid references entities on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  relation text check (relation in ('applied','contradicted','inspired')),
  value smallint,
  primary key (block_id, entity_id)
);

create table if not exists block_links (
  from_block uuid references blocks on delete cascade,
  to_block uuid references blocks on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  kind text check (kind in ('led_to','caused_by')),
  primary key (from_block, to_block)
);

create table if not exists media (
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
create index if not exists entries_user_date_idx on entries (user_id, date);
create index if not exists blocks_entry_position_idx on blocks (entry_id, position);
create index if not exists block_entities_entity_idx on block_entities (entity_id);
create index if not exists blocks_plain_text_fts_idx on blocks using gin (to_tsvector('english', coalesce(plain_text, '')));

-- RLS policies (every table has user_id and RLS)
alter table entries enable row level security;
drop policy if exists "own rows" on entries;
create policy "own rows" on entries for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table blocks enable row level security;
drop policy if exists "own rows" on blocks;
create policy "own rows" on blocks for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table entities enable row level security;
drop policy if exists "own rows" on entities;
create policy "own rows" on entities for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table block_entities enable row level security;
drop policy if exists "own rows" on block_entities;
create policy "own rows" on block_entities for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table block_links enable row level security;
drop policy if exists "own rows" on block_links;
create policy "own rows" on block_links for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table media enable row level security;
drop policy if exists "own rows" on media;
create policy "own rows" on media for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Storage: private bucket journal-media, owner-scoped folder {user_id}/...
insert into storage.buckets (id, name, public)
values ('journal-media', 'journal-media', false)
on conflict (id) do nothing;

drop policy if exists "own journal-media objects" on storage.objects;
create policy "own journal-media objects" on storage.objects for all
  using (
    bucket_id = 'journal-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'journal-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
