import type { Concept } from '../src/core/content/types';

export const caching: Concept = {
  id: 'caching',
  title: 'Caching',
  prerequisites: [],
  status: 'published',
  lesson: {
    title: 'Caching: keep hot data close',
    summary: 'Serve repeated reads from fast memory instead of the database.',
    minutes: 5,
    blocks: [
      {
        type: 'paragraph',
        text:
          'A cache is a small, fast store that sits in front of a slower one. When the same data is read again and again, ' +
          'the cache answers instead of the database, so reads get faster and the database does less work.',
      },
      { type: 'heading', text: 'Cache-aside, the pattern you will use most' },
      {
        type: 'bullets',
        items: [
          'The service checks the cache first.',
          'On a hit, it returns the cached value.',
          'On a miss, it reads the database, writes the value into the cache, then returns it.',
        ],
      },
      {
        type: 'diagram',
        caption: 'Cache-aside: the service talks to the cache first, the database only on a miss.',
        diagram: {
          version: 1,
          nodes: [
            { id: 'client', kind: 'client', label: 'Client', x: 40, y: 120 },
            { id: 'svc', kind: 'service', label: 'Service', x: 200, y: 120 },
            { id: 'cache', kind: 'cache', label: 'Cache', x: 360, y: 40 },
            { id: 'db', kind: 'database', label: 'Database', x: 360, y: 200 },
          ],
          edges: [
            { id: 'e1', from: 'client', to: 'svc' },
            { id: 'e2', from: 'svc', to: 'cache', label: '1. check' },
            { id: 'e3', from: 'svc', to: 'db', label: '2. on miss' },
          ],
        },
      },
      { type: 'heading', text: 'Keeping the cache fresh' },
      {
        type: 'bullets',
        items: [
          'TTL: every entry expires after a set time. Simple, but data can be stale until it expires.',
          'Invalidate on write: delete the cache entry whenever the database row changes.',
          'Eviction: when memory fills up, drop entries. LRU (least recently used) is the usual default.',
        ],
      },
      {
        type: 'tradeoffs',
        pros: ['Much faster reads', 'Less load on the database', 'Absorbs traffic spikes on popular items'],
        cons: ['Data can be stale', 'One more system to run and monitor', 'Cold cache after a restart hits the DB hard'],
      },
      {
        type: 'callout',
        tone: 'interview',
        text:
          'In an interview, say what you cache, how it stays fresh (TTL or invalidation), and what happens on a miss. ' +
          'Naming the read/write ratio shows you know when caching is worth it.',
      },
    ],
    check: {
      prompt: 'With cache-aside, what happens when the requested item is not in the cache?',
      options: [
        'The request fails and the client retries',
        'The service reads the database, stores the result in the cache, and returns it',
        'The cache fetches the item from the database by itself',
        'The service returns an empty response until the cache warms up',
      ],
      answerIndex: 1,
      explanation:
        'In cache-aside the application owns the logic: on a miss it loads from the database and fills the cache. ' +
        'A cache that loads from the database by itself is a different pattern, called read-through.',
    },
  },
  problems: [
    {
      id: 'url-shortener-read-path',
      prompt:
        'Design the read path of a URL shortener. Each short link is created once and opened millions of times. ' +
        'Opening a link must be fast.',
      hints: [
        'Reads vastly outnumber writes. What does that suggest?',
        'Short codes never change once created. How long can a cached entry live?',
      ],
      rubric: [
        { id: 'lb', text: 'Puts a load balancer in front of several service instances' },
        { id: 'cache', text: 'Adds a cache between the service and the database' },
        { id: 'aside', text: 'Reads from the cache first and falls back to the database on a miss' },
        { id: 'ttl', text: 'Explains how entries expire or get evicted (long TTL plus LRU works here)' },
      ],
      reference: {
        version: 1,
        nodes: [
          { id: 'client', kind: 'client', label: 'Browser', x: 40, y: 120 },
          { id: 'lb', kind: 'load_balancer', label: 'Load balancer', x: 180, y: 120 },
          { id: 'svc', kind: 'service', label: 'Redirect service', x: 330, y: 120 },
          { id: 'cache', kind: 'cache', label: 'Redis', x: 480, y: 40 },
          { id: 'db', kind: 'database', label: 'Links DB', x: 480, y: 200 },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb' },
          { id: 'e2', from: 'lb', to: 'svc' },
          { id: 'e3', from: 'svc', to: 'cache', label: 'get code' },
          { id: 'e4', from: 'svc', to: 'db', label: 'on miss' },
        ],
      },
      referenceNotes:
        'Links never change, so cache entries can live a long time and LRU keeps the popular ones in memory. ' +
        'The database is only touched for rarely used links, which keeps its load small.',
    },
  ],
};
