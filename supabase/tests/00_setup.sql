-- Test-only setup: a stand-in for the parts of Supabase that the migrations rely on, plus
-- assertion helpers. Never run this against a real Supabase project.

-- Supabase's roles and auth schema, minimally.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create schema if not exists auth;
create table if not exists auth.users (id uuid primary key);
-- In Supabase, auth.uid() reads the signed-in user from the request's JWT.
-- Here tests "sign in" with: set local request.jwt.claim.sub = '<uuid>'
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;

-- Test users.
insert into auth.users values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
on conflict do nothing;

-- Assertion helpers, usable from any role.
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.ok(condition boolean, description text) returns void
language plpgsql as $$
begin
  if condition is distinct from true then
    raise exception 'FAILED: %', description;
  end if;
  raise notice 'ok - %', description;
end $$;

create or replace function tests.eq(actual anyelement, expected anyelement, description text) returns void
language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FAILED: % (expected %, got %)', description, expected, actual;
  end if;
  raise notice 'ok - %', description;
end $$;

-- Runs `statement` and passes only if it raises an error whose message contains `expected`.
create or replace function tests.fails(statement text, expected text, description text) returns void
language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if position(lower(expected) in lower(sqlerrm)) > 0 then
      raise notice 'ok - %', description;
      return;
    end if;
    raise exception 'FAILED: % (wrong error: %)', description, sqlerrm;
  end;
  raise exception 'FAILED: % (no error raised)', description;
end $$;

grant execute on all functions in schema tests to anon, authenticated;
