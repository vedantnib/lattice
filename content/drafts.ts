// Concepts on the map that aren't written yet (card 17). They show as "coming soon".

import type { Concept, ConceptId } from '../src/core/content/types';

function draft(id: ConceptId, title: string, prerequisites: ConceptId[], summary: string): Concept {
  return {
    id,
    title,
    prerequisites,
    status: 'draft',
    lesson: {
      title,
      summary,
      minutes: 0,
      blocks: [],
      check: { prompt: 'TBD', options: ['TBD', 'TBD'], answerIndex: 0, explanation: 'TBD' },
    },
    problems: [],
  };
}

export const loadBalancing = draft('load-balancing', 'Load balancing', [], 'Spread traffic across servers so no single one is overwhelmed.');
export const replicationSharding = draft('replication-sharding', 'Replication & sharding', ['caching'], 'Copy and split data so the database scales.');
export const messageQueues = draft('message-queues', 'Message queues', ['load-balancing'], 'Hand slow work to background workers.');
