import { test } from 'node:test';
import assert from 'node:assert/strict';

import { describeProgressError, supabaseProgressRepo } from '../../lib/progressRepo';

// Minimal stand-in for the Supabase client that records every call.
function fakeClient(opts: { session?: { user: { id: string } } | null; rows?: { concept_id: string }[] } = {}) {
  const calls: string[] = [];
  const query: any = {
    select: (c: string) => (calls.push(`select ${c}`), query),
    eq: (c: string, v: string) => (calls.push(`eq ${c}=${v}`), query),
    upsert: (v: object, o: object) => (calls.push(`upsert ${JSON.stringify(v)} ${JSON.stringify(o)}`), query),
    delete: () => (calls.push('delete'), query),
    then: (resolve: (r: unknown) => void) => resolve({ data: opts.rows ?? [], error: null }),
  };
  const client: any = {
    auth: {
      getSession: async () => ({ data: { session: opts.session ?? null }, error: null }),
      signInAnonymously: async () => (calls.push('signInAnonymously'), { data: { user: { id: 'guest-1' } }, error: null }),
    },
    from: (t: string) => (calls.push(`from ${t}`), query),
  };
  return { client, calls };
}

test('reuses an existing session instead of creating a new guest', async () => {
  const { client, calls } = fakeClient({ session: { user: { id: 'user-1' } } });
  assert.equal(await supabaseProgressRepo(client).ensureUser(), 'user-1');
  assert.ok(!calls.includes('signInAnonymously'));
});

test('signs in as a guest when nobody is signed in', async () => {
  const { client, calls } = fakeClient({ session: null });
  assert.equal(await supabaseProgressRepo(client).ensureUser(), 'guest-1');
  assert.ok(calls.includes('signInAnonymously'));
});

test('loads only the user’s concept ids', async () => {
  const { client, calls } = fakeClient({ rows: [{ concept_id: 'caching' }, { concept_id: 'cdn' }] });
  assert.deepEqual(await supabaseProgressRepo(client).load('user-1'), ['caching', 'cdn']);
  assert.ok(calls.includes('eq user_id=user-1'));
});

test('add ignores duplicates (the table has no UPDATE permission)', async () => {
  const { client, calls } = fakeClient();
  await supabaseProgressRepo(client).add('user-1', 'caching');
  const upsert = calls.find((c) => c.startsWith('upsert'))!;
  assert.match(upsert, /"ignoreDuplicates":true/);
  assert.match(upsert, /"onConflict":"user_id,concept_id"/);
});

test('clear deletes only the user’s rows', async () => {
  const { client, calls } = fakeClient();
  await supabaseProgressRepo(client).clear('user-1');
  assert.deepEqual(calls.slice(-2), ['delete', 'eq user_id=user-1']);
});

test('error messages are readable', () => {
  assert.match(describeProgressError({ code: 'anonymous_provider_disabled', message: 'x' }), /anonymous sign-ins/);
  assert.match(describeProgressError(new TypeError('Network request failed')), /connection/);
  assert.equal(describeProgressError({ message: 'boom' }), 'boom');
  assert.match(describeProgressError(null), /Something went wrong/);
});
