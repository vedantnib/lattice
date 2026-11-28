import type { Catalog } from '../src/core/content/types';
import { caching } from './caching';
import { cdn } from './cdn';
import { loadBalancing, messageQueues, replicationSharding } from './drafts';

// Order here is the default order on the concept map (prerequisites are always moved first).
export const catalog: Catalog = {
  concepts: [caching, loadBalancing, cdn, replicationSharding, messageQueues],
};
