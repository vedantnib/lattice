-- Content tables: everyone reads published content, nobody writes it from the app,
-- and constraints reject malformed content.
begin;

-- The seed (applied twice by the test runner) loaded exactly the five MVP concepts.
select tests.eq((select count(*) from concepts), 5::bigint, 'seed loads 5 concepts (and is idempotent)');
select tests.eq((select count(*) from lessons), 5::bigint, 'seed loads 5 lessons');
select tests.eq((select count(*) from questions), 15::bigint, 'seed loads a 3-question bank per lesson');
select tests.eq((select count(*) from practice_problems), 5::bigint, 'seed loads 5 practice problems');
select tests.eq((select count(*) from concept_prerequisites), 3::bigint, 'seed loads 3 prerequisite links');

select sum(answer_index) as answers_before from questions \gset

-- Admin adds a draft concept, an unpublished lesson and an unpublished question.
insert into concepts (id, title, status) values ('rate-limiting', 'Rate limiting', 'draft');
insert into lessons (id, concept_id, title, published) values ('rate-limiting', 'rate-limiting', 'Rate limiting', false);
insert into questions (lesson_id, prompt, options, answer_index, published) values ('caching', 'Draft?', array['a','b'], 0, false);
-- (answer_index 0, so the sum of answers is unchanged by this row)

-- Signed-out users read published content, plus draft concepts (shown as "coming soon").
set local role anon;
select tests.eq((select count(*) from concepts), 6::bigint, 'signed-out users see all concepts, drafts included');
select tests.eq((select count(*) from lessons), 5::bigint, 'unpublished lessons are hidden');
select tests.eq((select count(*) from questions), 15::bigint, 'unpublished questions are hidden');
select tests.eq((select count(*) from practice_problems), 5::bigint, 'signed-out users see published problems');
select tests.fails(
  $$insert into questions (lesson_id, prompt, options, answer_index, published) values ('caching', 'x', array['a','b'], 0, true)$$,
  'row-level security', 'signed-out users cannot add questions');
update concepts set title = 'hacked' where id = 'caching';
delete from lessons;

-- Signed-in users can't write content either.
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select tests.fails(
  $$insert into concepts (id, title) values ('mine', 'Mine')$$, 'row-level security', 'students cannot add concepts');
update questions set answer_index = 0;
reset role;
select tests.eq((select title from concepts where id = 'caching'), 'Caching'::text, 'content updates from the app change nothing');
select tests.eq((select count(*) from lessons), 6::bigint, 'content deletes from the app change nothing');
select tests.eq((select sum(answer_index) from questions), :'answers_before'::bigint, 'students cannot change question answers');

-- Constraints catch malformed content when it's saved, even by an admin.
select tests.fails($$insert into questions (lesson_id, prompt, options, answer_index) values ('caching', 'x', array['a','b'], 2)$$,
  'check constraint', 'answer_index past the last option is rejected');
select tests.fails($$insert into questions (lesson_id, prompt, options, answer_index) values ('caching', 'x', array['a'], 0)$$,
  'check constraint', 'a question needs at least two options');
select tests.fails($$insert into questions (lesson_id, prompt, options, answer_index) values ('caching', '  ', array['a','b'], 0)$$,
  'check constraint', 'blank prompts are rejected');
select tests.fails($$insert into concepts (id, title) values ('Bad Id', 'x')$$, 'check constraint', 'concept ids must be slugs');
select tests.fails($$insert into concept_prerequisites values ('caching', 'caching')$$, 'check constraint',
  'a concept cannot require itself');
select tests.fails($$insert into lessons (id, concept_id, title, blocks) values ('x', 'caching', 'X', '{}')$$, 'check constraint',
  'lesson blocks must be a JSON array');
select tests.fails($$insert into practice_problems (id, concept_id, prompt, rubric, reference) values ('x', 'caching', 'P', '[]', '{"nodes":[],"edges":[]}')$$,
  'check constraint', 'practice problems need a rubric');

rollback;
