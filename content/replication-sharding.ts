import type { Concept } from '../src/core/content/types';

export const replicationSharding: Concept = {
  id: 'replication-sharding',
  title: 'Replication & sharding',
  prerequisites: ['caching'],
  status: 'published',
  lesson: {
    title: 'Replication & sharding: when one database isn’t enough',
    summary: 'Copy and split data so the database scales.',
    minutes: 6,
    blocks: [
      {
        type: 'paragraph',
        text:
          'Eventually one database machine runs out of room: too many reads, too many writes, or too much data. ' +
          'Replication and sharding are the two ways out, and they solve different problems.',
      },
      { type: 'heading', text: 'Replication: copies of the same data' },
      {
        type: 'bullets',
        items: [
          'One leader takes all the writes and streams every change to followers (replicas).',
          'Reads can go to any replica, so read capacity grows with each copy you add.',
          'If the leader dies, a follower is promoted, so the database keeps running.',
          'Catch: replicas lag slightly behind. A user can save a change, read from a replica and not see it yet. Send a user’s own reads to the leader right after they write.',
        ],
      },
      {
        type: 'diagram',
        caption: 'Writes go to the leader; replicas copy it and serve reads.',
        diagram: {
          version: 1,
          nodes: [
            { id: 'svc', kind: 'service', label: 'Service', x: 40, y: 120 },
            { id: 'leader', kind: 'database', label: 'Leader', x: 220, y: 40 },
            { id: 'r1', kind: 'database', label: 'Replica 1', x: 400, y: 120 },
            { id: 'r2', kind: 'database', label: 'Replica 2', x: 400, y: 210 },
          ],
          edges: [
            { id: 'e1', from: 'svc', to: 'leader', label: 'writes' },
            { id: 'e2', from: 'leader', to: 'r1', label: 'copies' },
            { id: 'e3', from: 'leader', to: 'r2', label: 'copies' },
            { id: 'e4', from: 'svc', to: 'r2', label: 'reads' },
          ],
        },
      },
      { type: 'heading', text: 'Sharding: splitting the data' },
      {
        type: 'bullets',
        items: [
          'Each shard holds part of the data, chosen by a shard key, for example users A–M on shard 1 and N–Z on shard 2.',
          'Writes and storage now spread across machines, which replication alone can’t do.',
          'Pick a key that spreads load evenly and keeps data you read together on one shard. A bad key creates a "hot" shard that does all the work.',
          'Queries across shards (joins, global counts) get slow and complicated, and moving data between shards is painful. Consistent hashing reduces how much data moves when you add a shard.',
        ],
      },
      {
        type: 'tradeoffs',
        pros: ['Replication: more reads and automatic failover', 'Sharding: more writes and more storage', 'Each machine stays small and manageable'],
        cons: ['Replicas can return slightly old data', 'Cross-shard queries are hard', 'Re-sharding later is a big project'],
      },
      {
        type: 'callout',
        tone: 'interview',
        text:
          'Scale in order: cache, then read replicas, then shard only when writes or data size outgrow one leader. ' +
          'When you do shard, say your shard key out loud and why it avoids hot shards.',
      },
    ],
    check: {
      prompt: 'Reads are fine, but write volume is now more than one database machine can handle. What helps most?',
      options: [
        'Add more read replicas',
        'Put a cache in front of the database',
        'Shard the data across several leaders by a good key',
        'Give cached entries a longer TTL',
      ],
      answerIndex: 2,
      explanation:
        'Replicas and caches only take reads off the leader; every write still lands on one machine. Sharding gives each ' +
        'shard its own leader, so writes spread out.',
    },
  },
  problems: [
    {
      id: 'chat-messages-store',
      prompt:
        'A chat app stores every message ever sent: billions of rows, growing fast. A single Postgres server can’t keep up ' +
        'with the writes or the storage. Design the message storage.',
      hints: ['What do users read together most often?', 'What happens to a shard if its machine dies?'],
      rubric: [
        { id: 'key', text: 'Shards messages by conversation id, so a conversation’s messages live on one shard' },
        { id: 'route', text: 'Has a clear way to find the right shard (shard map or consistent hashing)' },
        { id: 'replicas', text: 'Replicates each shard (leader plus replica) for failover' },
        { id: 'risk', text: 'Names a risk: hot shards from huge group chats, or replica lag on reads' },
      ],
      reference: {
        version: 1,
        nodes: [
          { id: 'client', kind: 'client', label: 'Chat app', x: 40, y: 140 },
          { id: 'lb', kind: 'load_balancer', label: 'Load balancer', x: 190, y: 140 },
          { id: 'svc', kind: 'service', label: 'Message API', x: 340, y: 140 },
          { id: 'sh1', kind: 'database', label: 'Shard 1', x: 500, y: 40 },
          { id: 'sh2', kind: 'database', label: 'Shard 2', x: 500, y: 140 },
          { id: 'sh3', kind: 'database', label: 'Shard 3', x: 500, y: 240 },
          { id: 'rep1', kind: 'database', label: 'Shard 1 replica', x: 660, y: 40 },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb' },
          { id: 'e2', from: 'lb', to: 'svc' },
          { id: 'e3', from: 'svc', to: 'sh1' },
          { id: 'e4', from: 'svc', to: 'sh2' },
          { id: 'e5', from: 'svc', to: 'sh3' },
          { id: 'e6', from: 'sh1', to: 'rep1', label: 'copies' },
        ],
      },
      referenceNotes:
        'The Message API hashes the conversation id to pick a shard, so loading a chat touches one shard. Every shard has a ' +
        'replica (only one drawn). Very large group chats can still overload a shard, so watch for hot shards and be ready ' +
        'to split them.',
    },
  ],
};
