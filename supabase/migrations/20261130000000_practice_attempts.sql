-- Lattice: practice attempts. One row each time a student finishes a practice problem:
-- which diagram they drew and which rubric items they ticked when comparing with the reference.

create table public.practice_attempts (
  id             bigint      generated always as identity primary key,
  user_id        uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  problem_id     text        not null references public.practice_problems (id) on delete cascade,
  diagram_id     uuid        references public.diagrams (id) on delete set null,
  checked_rubric text[]      not null default '{}',
  created_at     timestamptz not null default now()
);
create index practice_attempts_user_idx on public.practice_attempts (user_id, created_at desc);
create index practice_attempts_problem_idx on public.practice_attempts (problem_id);

-- Keep only rubric ids that exist on the problem, and make sure the diagram (if any) is the
-- student's own drawing for this problem.
create function public.check_practice_attempt() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  valid_ids text[];
begin
  select coalesce(array_agg(item->>'id'), '{}') into valid_ids
  from public.practice_problems p, jsonb_array_elements(p.rubric) item
  where p.id = new.problem_id and p.published;
  if not exists (select 1 from public.practice_problems where id = new.problem_id and published) then
    raise exception 'practice problem % does not exist or is not published', new.problem_id;
  end if;
  new.checked_rubric := array(select distinct x from unnest(new.checked_rubric) x where x = any (valid_ids));

  if new.diagram_id is not null and not exists (
    select 1 from public.diagrams d where d.id = new.diagram_id and d.user_id = new.user_id and d.problem_id = new.problem_id
  ) then
    raise exception 'diagram % is not this user''s drawing for problem %', new.diagram_id, new.problem_id;
  end if;
  return new;
end;
$$;

create trigger practice_attempts_check
  before insert on public.practice_attempts
  for each row execute function public.check_practice_attempt();

alter table public.practice_attempts enable row level security;

create policy "read own practice attempts" on public.practice_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own practice attempts" on public.practice_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);
