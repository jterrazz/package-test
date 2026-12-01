import { describe, expect, test } from 'vitest';

import { onBun } from '../bun.js';

describe('bun', () => {
    test('onBun — on a project bun test runs, the runner seam names bun:test and refuses vitest beside jest, and every other seam is kept as it is', () => {
        // Given - the runner seam and another one, as the preset declares them
        const runner = {
            fix: 'vitest is the runner this vocabulary speaks',
            packages: ['jest', '@jest/*'],
            seam: 'runner',
        };
        const clock = { fix: 'time is one primitive', packages: ['mockdate'], seam: 'clock' };

        // Then - the runner seam is bun's, the clock seam the same object
        expect([onBun(runner), onBun(clock)]).toStrictEqual([
            {
                fix: 'bun:test is the runner this project declares: `test`, `expect` and `mock` come from it',
                packages: ['vitest', '@vitest/*', 'jest', '@jest/*'],
                seam: 'runner',
            },
            clock,
        ]);
    });
});
