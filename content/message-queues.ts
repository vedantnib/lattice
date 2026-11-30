import type { Concept } from '../src/core/content/types';

export const messageQueues: Concept = {
  id: 'message-queues',
  title: 'Message queues',
  prerequisites: ['load-balancing'],
  status: 'published',
  lesson: {
    title: 'Message queues: do slow work later',
    summary: 'Hand slow work to background workers.',
    minutes: 5,
    blocks: [
      {
        type: 'paragraph',
        text:
          'Some work is too slow to do while a user waits: sending emails, resizing images, transcoding video. A message ' +
          'queue lets the API write a small "job" message and reply right away. Separate workers pick jobs off the queue ' +
          'and do the slow part in the background.',
      },
      {
        type: 'diagram',
        caption: 'The API adds a job and returns; workers take jobs from the queue at their own pace.',
        diagram: {
          version: 1,
          nodes: [
            { id: 'client', kind: 'client', label: 'Client', x: 40, y: 120 },
            { id: 'api', kind: 'service', label: 'API', x: 200, y: 120 },
            { id: 'q', kind: 'queue', label: 'Queue', x: 360, y: 120 },
            { id: 'w1', kind: 'service', label: 'Worker 1', x: 520, y: 60 },
            { id: 'w2', kind: 'service', label: 'Worker 2', x: 520, y: 180 },
          ],
          edges: [
            { id: 'e1', from: 'client', to: 'api' },
            { id: 'e2', from: 'api', to: 'q', label: 'add job' },
            { id: 'e3', from: 'q', to: 'w1' },
            { id: 'e4', from: 'q', to: 'w2' },
          ],
        },
      },
      { type: 'heading', text: 'What a queue gives you' },
      {
        type: 'bullets',
        items: [
          'Fast responses: the user isn’t stuck waiting for slow work.',
          'Spike absorption: a burst of jobs waits in the queue instead of overwhelming the workers.',
          'Independent scaling: add workers when the queue gets long, remove them when it’s empty.',
          'Retries: if a worker crashes mid-job, the message goes back on the queue for another worker.',
        ],
      },
      { type: 'heading', text: 'Rules that keep it safe' },
      {
        type: 'bullets',
        items: [
          'Most queues deliver at least once, so the same job can arrive twice. Make workers idempotent: running a job twice must have the same effect as once.',
          'Send jobs that keep failing to a dead-letter queue, so one bad message doesn’t block everything behind it.',
          'Don’t assume order. Many queues only keep order within a partition, if at all.',
          'Queue vs pub/sub: a queue gives each job to one worker; pub/sub gives each event to every subscriber.',
        ],
      },
      {
        type: 'tradeoffs',
        pros: ['Users get fast responses', 'Handles traffic spikes gracefully', 'Workers scale and fail independently'],
        cons: ['Work finishes later, so users need status updates', 'Duplicates and retries need careful design', 'Another system to run and monitor'],
      },
      {
        type: 'callout',
        tone: 'interview',
        text:
          'When you add a queue, also say how the user finds out the job is done (polling, a push notification or a ' +
          'webhook) and how you handle duplicates. Interviewers almost always ask both.',
      },
    ],
    check: {
      prompt: 'Your queue delivers each message at least once. Why must the worker be idempotent?',
      options: [
        'So it can process jobs in parallel',
        'Because the same job may be delivered more than once, and doing it twice must not cause harm',
        'So the queue can guarantee strict ordering',
        'Because idempotent workers use less memory',
      ],
      answerIndex: 1,
      explanation:
        '"At least once" means a job can arrive twice, for example after a worker times out. If charging a card or sending ' +
        'an email runs twice, users notice. Idempotent workers, such as ones that check a job id before acting, make duplicates harmless.',
    },
  },
  problems: [
    {
      id: 'video-upload-transcoding',
      prompt:
        'After uploading a video, users wait about two minutes for it to be transcoded before the upload request returns, ' +
        'and the server falls over when many people upload at once. Redesign the upload flow.',
      hints: ['Which part has to finish before you can tell the user "uploaded"?', 'How does the user find out the video is ready?'],
      rubric: [
        { id: 'return-fast', text: 'Stores the raw upload in object storage and responds right away' },
        { id: 'queue', text: 'Puts a transcode job on a queue instead of transcoding during the request' },
        { id: 'workers', text: 'Uses a pool of workers that scales with the queue length' },
        { id: 'safety', text: 'Handles failures: retries with idempotent jobs and a dead-letter queue' },
        { id: 'status', text: 'Tells the user when the video is ready (status in a database, polling or push)' },
      ],
      reference: {
        version: 1,
        nodes: [
          { id: 'client', kind: 'client', label: 'App', x: 40, y: 120 },
          { id: 'api', kind: 'service', label: 'Upload API', x: 200, y: 120 },
          { id: 'raw', kind: 'object_storage', label: 'Video storage', x: 380, y: 20 },
          { id: 'q', kind: 'queue', label: 'Transcode queue', x: 380, y: 120 },
          { id: 'w', kind: 'service', label: 'Transcoders', x: 560, y: 120 },
          { id: 'db', kind: 'database', label: 'Videos DB', x: 380, y: 220 },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api' },
          { id: 'e2', from: 'api', to: 'raw', label: 'save file' },
          { id: 'e3', from: 'api', to: 'q', label: 'add job' },
          { id: 'e4', from: 'q', to: 'w' },
          { id: 'e5', from: 'w', to: 'raw', label: 'save output' },
          { id: 'e6', from: 'w', to: 'db', label: 'mark ready' },
        ],
      },
      referenceNotes:
        'The upload returns as soon as the file is stored and the job is queued. Transcoders scale with queue length, check ' +
        'the job id before working so duplicates are harmless, and send repeat failures to a dead-letter queue. The app ' +
        'polls the video’s status, or gets a push notification, once it’s marked ready.',
    },
  ],
};
