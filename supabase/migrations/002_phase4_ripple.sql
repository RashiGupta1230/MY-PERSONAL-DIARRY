-- Phase 4: Recursive CTE helper for RippleGraph (depth limit 5, respects RLS via security invoker)

create or replace function get_block_ripple(
  root_block_id uuid,
  max_depth int default 5
)
returns table (
  from_block uuid,
  to_block uuid,
  kind text,
  depth int
)
language sql
stable
security invoker
as $$
  with recursive ripple as (
    select
      bl.from_block,
      bl.to_block,
      bl.kind,
      1 as depth,
      array[root_block_id, case when bl.from_block = root_block_id then bl.to_block else bl.from_block end] as visited
    from block_links bl
    where bl.user_id = auth.uid()
      and (bl.from_block = root_block_id or bl.to_block = root_block_id)

    union all

    select
      bl.from_block,
      bl.to_block,
      bl.kind,
      r.depth + 1 as depth,
      r.visited || (case when bl.from_block = r.visited[array_length(r.visited, 1)] then bl.to_block else bl.from_block end)
    from block_links bl
    join ripple r
      on bl.user_id = auth.uid()
     and r.depth < least(greatest(max_depth, 1), 5)
     and (
       bl.from_block = r.visited[array_length(r.visited, 1)]
       or bl.to_block = r.visited[array_length(r.visited, 1)]
     )
    where not (
      (case when bl.from_block = r.visited[array_length(r.visited, 1)] then bl.to_block else bl.from_block end) = any(r.visited)
    )
  )
  select distinct on (from_block, to_block)
    from_block,
    to_block,
    kind,
    depth
  from ripple
  order by from_block, to_block, depth asc;
$$;
