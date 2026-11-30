-- Lattice: content lives in the database.
--   concepts ─< concept_prerequisites >─ concepts
--   concepts ─< lessons ─< questions (the question bank)
--   concepts ─< practice_problems
--   questions ─< question_attempts (one row per answer a student picks)
--
-- Anyone can read published content (no sign-in needed); nobody can write it from the app.
-- Edit content in the Supabase dashboard, which bypasses row-level security.
-- Constraints reject malformed content at save time, e.g. an answer_index past the last option.

create table public.concepts (
  id         text        primary key check (id ~ '^[a-z0-9-]+$'),
  title      text        not null check (length(trim(title)) > 0),
  summary    text        not null default '',
  position   int         not null default 0,
  status     text        not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.concept_prerequisites (
  concept_id      text not null references public.concepts (id) on delete cascade,
  prerequisite_id text not null references public.concepts (id) on delete cascade,
  primary key (concept_id, prerequisite_id),
  check (concept_id <> prerequisite_id)
);

create table public.lessons (
  id         text        primary key check (id ~ '^[a-z0-9-]+$'),
  concept_id text        not null references public.concepts (id) on delete cascade,
  position   int         not null default 0,
  title      text        not null check (length(trim(title)) > 0),
  minutes    int         not null default 5 check (minutes between 1 and 60),
  blocks     jsonb       not null default '[]' check (jsonb_typeof(blocks) = 'array'),
  published  boolean     not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lessons_concept_idx on public.lessons (concept_id, position);

create table public.questions (
  id           uuid        primary key default gen_random_uuid(),
  lesson_id    text        not null references public.lessons (id) on delete cascade,
  position     int         not null default 0,
  prompt       text        not null check (length(trim(prompt)) > 0),
  options      text[]      not null check (cardinality(options) between 2 and 6),
  answer_index int         not null check (answer_index >= 0 and answer_index < cardinality(options)),
  explanation  text        not null default '',
  difficulty   smallint    not null default 1 check (difficulty between 1 and 3),
  published    boolean     not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index questions_lesson_idx on public.questions (lesson_id, position);

create table public.practice_problems (
  id              text        primary key check (id ~ '^[a-z0-9-]+$'),
  concept_id      text        not null references public.concepts (id) on delete cascade,
  position        int         not null default 0,
  prompt          text        not null check (length(trim(prompt)) > 0),
  hints           text[]      not null default '{}',
  rubric          jsonb       not null check (jsonb_typeof(rubric) = 'array' and jsonb_array_length(rubric) > 0),
  reference       jsonb       not null check (jsonb_typeof(reference) = 'object' and reference ? 'nodes' and reference ? 'edges'),
  reference_notes text        not null default '',
  published       boolean     not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index practice_problems_concept_idx on public.practice_problems (concept_id, position);

-- Every answer a student picks. `correct` is set by the database, not trusted from the app.
create table public.question_attempts (
  id           bigint      generated always as identity primary key,
  user_id      uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  question_id  uuid        not null references public.questions (id) on delete cascade,
  chosen_index int         not null check (chosen_index >= 0),
  correct      boolean     not null,
  answered_at  timestamptz not null default now()
);
create index question_attempts_user_idx on public.question_attempts (user_id, answered_at desc);
create index question_attempts_question_idx on public.question_attempts (question_id);

create function public.grade_question_attempt() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  q public.questions;
begin
  select * into q from public.questions where id = new.question_id and published;
  if not found then
    raise exception 'question % does not exist or is not published', new.question_id;
  end if;
  if new.chosen_index >= cardinality(q.options) then
    raise exception 'chosen_index % is out of range', new.chosen_index;
  end if;
  new.correct := new.chosen_index = q.answer_index;
  return new;
end;
$$;

create trigger question_attempts_grade
  before insert on public.question_attempts
  for each row execute function public.grade_question_attempt();

-- updated_at on content edits (set_updated_at() comes from the first migration).
create trigger concepts_set_updated_at before update on public.concepts for each row execute function public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons for each row execute function public.set_updated_at();
create trigger questions_set_updated_at before update on public.questions for each row execute function public.set_updated_at();
create trigger practice_problems_set_updated_at before update on public.practice_problems for each row execute function public.set_updated_at();

-- Row-level security.
alter table public.concepts enable row level security;
alter table public.concept_prerequisites enable row level security;
alter table public.lessons enable row level security;
alter table public.questions enable row level security;
alter table public.practice_problems enable row level security;
alter table public.question_attempts enable row level security;

-- Draft concepts are visible (they show as "coming soon"); their lessons stay hidden until published.
create policy "anyone reads concepts" on public.concepts
  for select to anon, authenticated using (true);
create policy "anyone reads prerequisites" on public.concept_prerequisites
  for select to anon, authenticated using (true);
create policy "anyone reads published lessons" on public.lessons
  for select to anon, authenticated using (published);
create policy "anyone reads published questions" on public.questions
  for select to anon, authenticated
  using (published and exists (select 1 from public.lessons l where l.id = lesson_id and l.published));
create policy "anyone reads published problems" on public.practice_problems
  for select to anon, authenticated using (published);

create policy "read own attempts" on public.question_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own attempts" on public.question_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);
