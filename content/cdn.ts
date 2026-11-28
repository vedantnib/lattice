import type { Concept } from '../src/core/content/types';

export const cdn: Concept = {
  id: 'cdn',
  title: 'CDNs',
  prerequisites: ['caching'],
  status: 'published',
  lesson: {
    title: 'CDNs: caching at the edge',
    summary: 'Copy static files to servers near your users so they load fast everywhere.',
    minutes: 4,
    blocks: [
      {
        type: 'paragraph',
        text:
          'A content delivery network (CDN) is a cache spread across many cities. Static files like images, video and ' +
          'JavaScript are copied to edge servers, so a user in Mumbai downloads them from Mumbai, not from Virginia.',
      },
      {
        type: 'bullets',
        items: [
          'The first request in a region misses and the edge fetches the file from your origin (often object storage).',
          'Later requests in that region are served from the edge.',
          'Cache-Control headers decide how long the edge keeps each file.',
        ],
      },
      {
        type: 'tradeoffs',
        pros: ['Lower latency worldwide', 'Takes most bandwidth off your servers', 'Helps absorb traffic spikes'],
        cons: ['Changing a file means invalidating or versioning it', 'Costs money per GB', 'Little help for personalized data'],
      },
      {
        type: 'callout',
        tone: 'tip',
        text: 'Put a version or hash in file names (logo.3f9a.png). A new name is a new file, so you never wait for an old copy to expire.',
      },
    ],
    check: {
      prompt: 'Which content benefits most from a CDN?',
      options: [
        'A user’s private account balance',
        'Product images shown to every visitor',
        'A write-heavy chat message stream',
        'Admin-only reports generated on demand',
      ],
      answerIndex: 1,
      explanation: 'CDNs shine for content that is the same for many users and changes rarely, like product images.',
    },
  },
  problems: [
    {
      id: 'photo-app-images',
      prompt:
        'A photo-sharing app has users on every continent and photos load slowly outside the US. ' +
        'Redesign how photos are stored and served.',
      hints: ['Where do the photo files live today?', 'Photos never change after upload.'],
      rubric: [
        { id: 'storage', text: 'Stores photo files in object storage, not the database' },
        { id: 'cdn', text: 'Serves photos through a CDN with object storage as the origin' },
        { id: 'split', text: 'Keeps API calls (feeds, likes) on the normal service path' },
        { id: 'cache-headers', text: 'Uses long cache lifetimes because photos are immutable' },
      ],
      reference: {
        version: 1,
        nodes: [
          { id: 'client', kind: 'client', label: 'Mobile app', x: 40, y: 120 },
          { id: 'cdn', kind: 'cdn', label: 'CDN', x: 200, y: 40 },
          { id: 'store', kind: 'object_storage', label: 'Photo bucket', x: 380, y: 40 },
          { id: 'lb', kind: 'load_balancer', label: 'Load balancer', x: 200, y: 200 },
          { id: 'svc', kind: 'service', label: 'Feed API', x: 380, y: 200 },
          { id: 'db', kind: 'database', label: 'Metadata DB', x: 540, y: 200 },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'cdn', label: 'photos' },
          { id: 'e2', from: 'cdn', to: 'store', label: 'on miss' },
          { id: 'e3', from: 'client', to: 'lb', label: 'API' },
          { id: 'e4', from: 'lb', to: 'svc' },
          { id: 'e5', from: 'svc', to: 'db' },
        ],
      },
      referenceNotes:
        'Photo bytes go through the CDN; only small metadata requests reach your servers. ' +
        'Because photos never change, the edge can keep them for a year.',
    },
  ],
};
