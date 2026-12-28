import type { MatrixRow } from '../../chain/capability.js';
import type { ActionsOf, SetupsOf } from '../../chain/chain.js';
import { sharing } from '../../chain/context/with.capability.js';
import { defineSpecification } from '../../chain/define-specification.js';
import { getCallerDir } from '../../chain/paths/caller.js';
import { clock } from '../../clock/clock.capability.js';
import { processClock } from '../../clock/process-clock.adapter.js';
import { databaseSet } from '../../services/seed/database-set.adapter.js';
import { seed } from '../../services/seed/seed.capability.js';
import { mswNode } from '../../stubs/delivery/same-process/msw-node.adapter.js';
import { intercept } from '../../stubs/intercept/intercept.capability.js';
import type { JobConfig, JobSpecificationOptions } from './job.handle.js';
import { trigger } from './trigger.action.js';

const composition = {
    actions: [trigger],
    capabilities: [clock, intercept, seed, sharing],
    options: {
        jobs: { group: 'Constructor option', name: 'jobs', probe: 'jobs:' },
        root: { group: 'Constructor option', name: 'root', probe: 'root:' },
        services: { group: 'Constructor option', name: 'services', probe: 'services:' },
    } satisfies Record<keyof JobSpecificationOptions, MatrixRow>,
} as const;

/** The chain `specification.job()` hands out; jobs run in this process (`server-sees-declared-services`). */
export interface JobSpecification<DatabaseKey extends string = string>
    extends
        ActionsOf<typeof composition>,
        SetupsOf<typeof composition, JobSpecification<DatabaseKey>, DatabaseKey> {}

export const jobDefinition = defineSpecification<JobSpecification>()({
    ...composition,
    adapters: (config: JobConfig) => ({
        clock: processClock,
        databases: databaseSet(config),
        jobs: config.jobs ?? [],
        network: mswNode,
    }),
    locate: getCallerDir,
});
