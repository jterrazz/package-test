import { describe, expect, test, vi } from 'vitest';

import { clock } from '../../../clock/clock.js';
import { fakeService } from '../../../services/startup/__tests__/orchestrator.fixtures.js';
import type { CallLog } from '../../../services/startup/__tests__/orchestrator.fixtures.js';
import { Orchestrator } from '../../../services/startup/orchestrator.js';
import { startIntegration } from '../integration.handle.js';

describe('integration.handle', () => {
    test('integration.handle — starts only declared services and releases each at cleanup', async () => {
        // Given - a local service that reports each acquisition and release
        using _ = clock.at('2026-09-25T10:00:00.000Z');
        const log: CallLog = [];
        const files = fakeService(log, 'sqlite', { defaultPort: 0 });
        const start = vi.spyOn(Orchestrator.prototype, 'start');
        const printed = vi.spyOn(console, 'log').mockReturnValue();

        // When - a pure subject and one backed by the service each start and finish
        try {
            const pure = await startIntegration({ root: import.meta.dirname });
            await pure.cleanup();
            const backed = await startIntegration({
                root: import.meta.dirname,
                services: { files },
            });
            await backed.cleanup();

            // Then - only the subject with a service started infrastructure, its isolation released
            expect(start).toHaveBeenCalledOnce();
            expect(log.filter((line) => !line.startsWith('initialize'))).toStrictEqual([
                `acquire sqlite ${process.env.VITEST_POOL_ID}`,
                'release sqlite',
            ]);
        } finally {
            start.mockRestore();
            printed.mockRestore();
        }
    });
});
