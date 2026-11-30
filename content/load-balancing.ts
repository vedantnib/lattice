import type { Concept } from '../src/core/content/types';

export const loadBalancing: Concept = {
  id: 'load-balancing',
  title: 'Load balancing',
  prerequisites: [],
  status: 'published',
  lesson: {
    title: 'Load balancing: many servers, one front door',
    summary: 'Spread traffic across servers so no single one is overwhelmed.',
    minutes: 5,
    blocks: [
      {
        type: 'paragraph',
        text:
          'One server can only handle so many requests. A load balancer sits in front of a group of identical servers ' +
          'and hands each incoming request to one of them. Clients only ever see the load balancer, so you can add or ' +
          'remove servers behind it without anyone noticing.',
      },
      {
        type: 'diagram',
        caption: 'Clients talk to the load balancer; it picks a healthy server for each request.',
        diagram: {
          version: 1,
          nodes: [
            { id: 'client', kind: 'client', label: 'Client', x: 40, y: 120 },
            { id: 'lb', kind: 'load_balancer', label: 'Load balancer', x: 200, y: 120 },
            { id: 's1', kind: 'service', label: 'Server 1', x: 380, y: 30 },
            { id: 's2', kind: 'service', label: 'Server 2', x: 380, y: 120 },
            { id: 's3', kind: 'service', label: 'Server 3', x: 380, y: 210 },
          ],
          edges: [
            { id: 'e1', from: 'client', to: 'lb' },
            { id: 'e2', from: 'lb', to: 's1' },
            { id: 'e3', from: 'lb', to: 's2' },
            { id: 'e4', from: 'lb', to: 's3' },
          ],
        },
      },
      { type: 'heading', text: 'How it picks a server' },
      {
        type: 'bullets',
        items: [
          'Round robin: take turns. Simple, and fine when requests cost about the same.',
          'Least connections: send to the server with the fewest requests in flight. Better when some requests are slow.',
          'Hashing: send the same user (or key) to the same server every time. Useful when a server keeps per-user data warm.',
        ],
      },
      { type: 'heading', text: 'Health checks and stateless servers' },
      {
        type: 'bullets',
        items: [
          'The load balancer pings each server regularly and stops sending traffic to one that fails, so a crash doesn’t take the app down.',
          'This only works if servers are stateless: any server can handle any request. Keep sessions and uploads in a shared store (a cache, database or object storage), not on the server’s own disk or memory.',
          'Layer 4 balancers route by IP and port and are very fast. Layer 7 balancers read HTTP, so they can route by path, like /api to one group and /images to another.',
        ],
      },
      {
        type: 'tradeoffs',
        pros: ['Scale by adding servers', 'Survives a server crashing', 'Deploy one server at a time with no downtime'],
        cons: [
          'The load balancer can become a single point of failure (run two, or use a managed one)',
          'Sticky sessions spread load unevenly',
          'One more network hop',
        ],
      },
      {
        type: 'callout',
        tone: 'interview',
        text:
          'Say three things: the servers are stateless, health checks remove broken ones, and the load balancer itself is ' +
          'redundant. That covers most follow-up questions before they’re asked.',
      },
    ],
    check: {
      prompt: 'Why should the servers behind a load balancer be stateless?',
      options: [
        'Stateless servers use less memory, so they are cheaper',
        'Any server can handle any request, so traffic can go anywhere and servers can be added or removed freely',
        'Load balancers can only connect to stateless servers',
        'It makes each individual request faster',
      ],
      answerIndex: 1,
      explanation:
        'If a server keeps a user’s session in its own memory, that user is stuck with that server, and losing it loses ' +
        'their session. With state in a shared store, the load balancer is free to route each request anywhere.',
    },
  },
  problems: [
    {
      id: 'ticket-sale-spike',
      prompt:
        'A ticket-booking API runs on a single server. It crashes whenever a big concert goes on sale. ' +
        'Redesign it to handle 10 times the traffic and keep working if one server dies.',
      hints: ['What happens to logged-in users if the server holding their session goes away?', 'How does the system know a server has died?'],
      rubric: [
        { id: 'many', text: 'Runs several identical service instances behind a load balancer' },
        { id: 'health', text: 'Uses health checks so traffic stops going to a failed server' },
        { id: 'stateless', text: 'Keeps services stateless, with sessions in a shared store such as Redis' },
        { id: 'lb-ha', text: 'Avoids a single point of failure at the load balancer (redundant or managed)' },
      ],
      reference: {
        version: 1,
        nodes: [
          { id: 'client', kind: 'client', label: 'Browser', x: 40, y: 120 },
          { id: 'lb', kind: 'load_balancer', label: 'Load balancer', x: 200, y: 120 },
          { id: 's1', kind: 'service', label: 'Booking API 1', x: 380, y: 30 },
          { id: 's2', kind: 'service', label: 'Booking API 2', x: 380, y: 120 },
          { id: 's3', kind: 'service', label: 'Booking API 3', x: 380, y: 210 },
          { id: 'sessions', kind: 'cache', label: 'Session store', x: 560, y: 60 },
          { id: 'db', kind: 'database', label: 'Bookings DB', x: 560, y: 180 },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb' },
          { id: 'e2', from: 'lb', to: 's1' },
          { id: 'e3', from: 'lb', to: 's2' },
          { id: 'e4', from: 'lb', to: 's3' },
          { id: 'e5', from: 's2', to: 'sessions' },
          { id: 'e6', from: 's2', to: 'db' },
        ],
      },
      referenceNotes:
        'Every Booking API instance talks to the same session store and database (only one set of arrows is drawn to keep it ' +
        'readable). Health checks drop a crashed instance within seconds, and because sessions live in Redis, users on that ' +
        'instance just land on another one. For the spike itself, add instances ahead of the sale or autoscale on CPU.',
    },
  ],
};
