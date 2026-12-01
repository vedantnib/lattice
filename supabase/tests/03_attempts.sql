-- question_attempts and practice_attempts: graded and checked by the database, owner-only.
begin;

set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select id as qid, answer_index as ans from questions where lesson_id = 'caching' and position = 0 \gset

-- The app sends only question_id and chosen_index; the database decides `correct`.
insert into question_attempts (question_id, chosen_index) values (:'qid', :ans);
insert into question_attempts (question_id, chosen_index, correct) values (:'qid', (:ans + 1) % 2, true); -- lies about correct
select tests.eq((select array_agg(correct order by id) from question_attempts), array[true, false],
  'answers are graded by the database, not trusted from the app');
select tests.fails(format($$insert into question_attempts (question_id, chosen_index) values (%L, 9)$$, :'qid'),
  'out of range', 'an option number past the end is rejected');

-- Practice: drawing for the problem, then an attempt with valid, bogus and duplicate rubric ids.
insert into diagrams (concept_id, problem_id, doc) values ('caching', 'url-shortener-read-path', '{"version":1,"nodes":[],"edges":[]}');
select id as did from diagrams \gset
insert into practice_attempts (problem_id, diagram_id, checked_rubric)
  values ('url-shortener-read-path', :'did', array['lb', 'cache', 'bogus', 'lb']);
select tests.eq((select checked_rubric from practice_attempts), array['cache', 'lb'],
  'only real rubric ids are kept, once each');
select tests.fails($$insert into practice_attempts (problem_id) values ('no-such-problem')$$,
  'does not exist', 'attempts need a real, published problem');
select tests.fails(format($$insert into practice_attempts (problem_id, diagram_id) values ('photo-app-images', %L)$$, :'did'),
  'not this user', 'the diagram must be for the same problem');

-- User B: sees none of A's attempts and can't attach A's drawing.
set local request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select tests.eq((select count(*) from question_attempts), 0::bigint, 'user B cannot see A''s answers');
select tests.eq((select count(*) from practice_attempts), 0::bigint, 'user B cannot see A''s practice attempts');
select tests.fails(format($$insert into practice_attempts (problem_id, diagram_id) values ('url-shortener-read-path', %L)$$, :'did'),
  'not this user', 'user B cannot attach A''s drawing');

-- Signed out: no writes.
set local role anon;
select tests.fails(format($$insert into question_attempts (question_id, chosen_index) values (%L, 0)$$, :'qid'),
  'row-level security', 'signed-out users cannot record answers');

rollback;
