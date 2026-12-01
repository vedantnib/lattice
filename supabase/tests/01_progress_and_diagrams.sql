-- concept_progress and diagrams: each user only sees and changes their own rows.
begin;

-- User A completes a concept (twice: the app's insert-or-ignore) and saves a diagram.
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
insert into concept_progress (concept_id) values ('caching') on conflict (user_id, concept_id) do nothing;
insert into concept_progress (concept_id) values ('caching') on conflict (user_id, concept_id) do nothing;
insert into diagrams (concept_id, doc) values ('sandbox', '{"version":1,"nodes":[],"edges":[]}');
select tests.eq((select count(*) from concept_progress), 1::bigint, 'completing a concept twice keeps one row');
select tests.eq((select count(*) from diagrams), 1::bigint, 'user A sees their diagram');
select tests.fails(
  $$insert into concept_progress (concept_id) values ('Bad Id!')$$, 'check constraint', 'malformed concept ids are rejected');
select tests.fails(
  $$insert into diagrams (concept_id, doc) values ('sandbox', '[]')$$, 'check constraint', 'diagram JSON must have nodes and edges');

-- User B can't see, change or delete A's rows.
set local request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select tests.eq((select count(*) from concept_progress), 0::bigint, 'user B cannot see A''s progress');
select tests.eq((select count(*) from diagrams), 0::bigint, 'user B cannot see A''s diagrams');
select tests.fails(
  $$insert into concept_progress (user_id, concept_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cdn')$$,
  'row-level security', 'user B cannot add progress for A');
update diagrams set problem_id = 'hacked';
delete from concept_progress;

-- Signed out: nothing.
set local role anon;
select tests.eq((select count(*) from concept_progress), 0::bigint, 'signed-out users see no progress');

-- A's data survived B's attempts.
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select tests.eq((select count(*) from concept_progress), 1::bigint, 'B''s delete did not touch A''s progress');
select tests.ok((select problem_id is null from diagrams limit 1), 'B''s update did not touch A''s diagram');

-- updated_at is set by the trigger on every edit. (now() is fixed for a whole transaction, so
-- instead of waiting, try to write an old timestamp and check the trigger overwrote it.)
update diagrams set updated_at = '2000-01-01' where true;
select tests.ok((select updated_at > '2001-01-01' from diagrams limit 1), 'the trigger sets updated_at on every edit');

-- Reset progress deletes only A's rows.
delete from concept_progress where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select tests.eq((select count(*) from concept_progress), 0::bigint, 'reset deletes the user''s own progress');

rollback;

-- Deleting a user deletes their data.
begin;
insert into concept_progress (user_id, concept_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'caching');
delete from auth.users where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select tests.eq((select count(*) from concept_progress where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0::bigint,
  'deleting a user cascades to their progress');
rollback;
