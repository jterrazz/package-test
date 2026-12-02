import { directory, packed } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { cli } from '../packed-cli.specification.js';

describe('bun', () => {
    test('under bun test the node entry loads with no vitest, and the helpers built on Vitest refuse by name', async () => {
        // Given - a consumer's project run by bun test, calling mockOf and ruleTester from the installed tarball
        const result = await cli
            .link('@jterrazz/test', packed())
            .fixture(directory('./__fixtures__/bun/'))
            .exec('run.mjs src/vitest-only.test.ts');

        // Then - the entry loaded, and each helper said why it does not run there and what to use instead
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toMatch(`
            bun 1.4.5+a7733435c
            (pass) the Vitest-only helpers under bun test > mockOf is refused, naming the double this runner offers
            (pass) the Vitest-only helpers under bun test > ruleTester is refused, naming the runner it needs
            (pass) the Vitest-only helpers under bun test > the entry required no vitest and no vitest-mock-extended
        `);
    });

    test('under bun test the clock pins, moves, refuses and gives time back as it does under Vitest', async () => {
        // Given - a consumer's project run by bun test, taking the clock from the installed tarball
        const result = await cli
            .link('@jterrazz/test', packed())
            .fixture(directory('./__fixtures__/bun/'))
            .exec('run.mjs src/clock.test.ts');

        // Then - every contract of the Vitest clock holds on bun's own timers
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toMatch(`
            bun 1.4.5+a7733435c
            (pass) clock under bun test > a calendar pinned by at refuses a second clock too
            (pass) clock under bun test > a second clock inside the first is refused, not nested
            (pass) clock under bun test > advance moves the pinned calendar forward
            (pass) clock under bun test > advance with no clock pinned is refused
            (pass) clock under bun test > an instant that is not one is refused
            (pass) clock under bun test > at gives the real calendar back when its scope ends
            (pass) clock under bun test > at leaves the scheduler real
            (pass) clock under bun test > at pins Date and Date.now at the stated instant
            (pass) clock under bun test > run fires what came due when the clock is advanced past it
            (pass) clock under bun test > run gives the real scheduler and calendar back when its scope ends
            (pass) clock under bun test > run with no instant freezes the real one
        `);
    });
});
