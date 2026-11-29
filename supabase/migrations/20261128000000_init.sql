-- Lattice: initial schema.
-- Lesson content lives in the app bundle (content/), so the database only stores user data.
-- Every table is protected by row-level security: a user can only touch their own rows.

-- Which concepts a user has completed. One row per (user, concept).
create table public.concept_progress (
  user_id      uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id   text        not null check (concept_id ~ '^[a-z0-9-]+$'),
  completed_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

-- Diagrams users draw on the canvas, stored as the DiagramDoc JSON from src/core/diagram/types.ts.
create table public.diagrams (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id  text        not null,
  problem_id  text,
  doc         jsonb       not null check (jsonb_typeof(doc) = 'object' and doc ? 'nodes' and doc ? 'edges'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index diagrams_user_updated_idx on public.diagrams (user_id, updated_at desc);

-- Keep updated_at current on every update.
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger diagrams_set_updated_at
  before update on public.diagrams
  for each row execute function public.set_updated_at();

-- Row-level security. (select auth.uid()) is evaluated once per query instead of once per row.
alter table public.concept_progress enable row level security;
alter table public.diagrams enable row level security;

create policy "read own progress" on public.concept_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own progress" on public.concept_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "delete own progress" on public.concept_progress
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "read own diagrams" on public.diagrams
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own diagrams" on public.diagrams
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own diagrams" on public.diagrams
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own diagrams" on public.diagrams
  for delete to authenticated using ((select auth.uid()) = user_id);
