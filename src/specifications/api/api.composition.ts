import type { MatrixRow } from '../../chain/capability.js';
import type { ActionsOf, SetupsOf } from '../../chain/chain.js';
import type { Started } from '../../chain/config.js';
import { headers } from '../../chain/context/headers.capability.js';
import { sharing } from '../../chain/context/with.capability.js';
import { defineSpecification } from '../../chain/define-specification.js';
import { getCallerDir } from '../../chain/paths/caller.js';
import { clock } from '../../clock/clock.capability.js';
import { processClock } from '../../clock/process-clock.adapter.js';
import { databaseSet } from '../../services/seed/database-set.adapter.js';
import { seed } from '../../services/seed/seed.capability.js';
import { mswNode } from '../../stubs/delivery/same-process/msw-node.adapter.js';
import { intercept } from '../../stubs/intercept/intercept.capability.js';
import type { ApiConfig, ApiServedOptions } from './api.handle.js';
import { del, get, post, put, request } from './request/request.action.js';

const composition = {
    actions: [request, get, post, put, del],
    capabilities: [clock, headers, intercept, seed, sharing],
    options: {
        root: { group: 'Constructor option', name: 'root', probe: 'root:' },
        server: { group: 'Constructor option', name: 'server', probe: 'server:' },
        services: { group: 'Constructor option', name: 'services', probe: 'services:' },
    } satisfies Record<keyof ApiServedOptions, MatrixRow>,
} as const;

/** The chain `specification.api()` hands out; the app answers in this process (`server-sees-declared-services`). */
export interface ApiSpecification<DatabaseKey extends string = string>
    extends
        ActionsOf<typeof composition>,
        SetupsOf<typeof composition, ApiSpecification<DatabaseKey>, DatabaseKey> {}

export const apiDefinition = defineSpecification<ApiSpecification, Started<ApiConfig, 'server'>>()({
    ...composition,
    adapters: (config: Started<ApiConfig, 'server'>) => ({
        clock: processClock,
        databases: databaseSet(config),
        network: mswNode,
        server: config.server,
    }),
    locate: getCallerDir,
});
