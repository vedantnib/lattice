import type { Catalog } from '../src/core/content/types';
import { caching } from './caching';
import { cdn } from './cdn';
import { loadBalancing } from './load-balancing';
import { messageQueues } from './message-queues';
import { replicationSharding } from './replication-sharding';

// Order here is the default order on the concept map (prerequisites are always moved first).
export const catalog: Catalog = {
  concepts: [caching, loadBalancing, cdn, replicationSharding, messageQueues],
};
