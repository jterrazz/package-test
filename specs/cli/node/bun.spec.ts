import { directory, packed } from '@jterrazz/test';
import { spawnSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import type { TestContext } from 'vitest';

import { cli } from '../packed-cli.specification.js';

// invariant: absent, never another version: a bun on PATH is run, and the revision each test states refuses any but 1.4.5. CI provisions no Bun yet (ADR-025, Consequences), so there the proof is skipped, named in the report.
const BUN_ABSENT = spawnSync('bun', ['--revision']).error !== undefined;

const NOT_PROVED =
    'SKIPPED, NOT PROVED: no `bun` on PATH, so the Bun mode is unproved on this machine (ADR-025: CI provisions no Bun 1.4.5 yet)';

if (BUN_ABSENT) {
    process.stderr.write(`\n${NOT_PROVED}\n\n`);
}

function skippedWithoutBun(context: TestContext): void {
    if (BUN_ABSENT) {
        context.skip(NOT_PROVED);
    }
}

describe('bun', () => {
    test('under bun test the node entry loads with no vitest, and the helpers built on Vitest refuse by name', async (context) => {
        skippedWithoutBun(context);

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

    test('under bun test the clock pins, moves, refuses and gives time back as it does under Vitest', async (context) => {
        skippedWithoutBun(context);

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
            (pass) clock under bun test > a wait that a promise starts fires on the next advance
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

    test('under Vitest on Bun the helpers built on Vitest work, and the clock holds Vitest’s timers', async (context) => {
        skippedWithoutBun(context);

        // Given - a consumer's project run by Vitest on Bun, in each pool, from the installed tarball
        const result = await cli
            .link('@jterrazz/test', packed())
            .link('oxlint')
            .link('vitest')
            .fixture(directory('./__fixtures__/vitest-on-bun/'))
            .exec('run.mjs');

        // Then - the runner is read off Vitest's worker and never off the runtime, so nothing is refused
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toMatch(`
            bun 1.4.5+a7733435c
            forks: clock held by Vitest passed, debugger; passed, mockOf doubles a nested member passed, on Bun passed
            threads: clock held by Vitest passed, debugger; passed, mockOf doubles a nested member passed, on Bun passed
            vmThreads: clock held by Vitest passed, debugger; passed, mockOf doubles a nested member passed, on Bun passed
        `);
    });
});
