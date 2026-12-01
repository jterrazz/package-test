import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import type { onTestFinished, TestRunner } from 'vitest';

import { isRecord } from '../../../lint/kit/project/json-shape.js';
import { invariant } from '../refusals/refusal.js';
import { esModule, testRunner } from './runner-module.js';

type Hooks = { onTestFinished: typeof onTestFinished; TestRunner: typeof TestRunner };

function isHooks(loaded: unknown): loaded is Hooks {
    return (
        isRecord(loaded) &&
        typeof loaded.onTestFinished === 'function' &&
        typeof loaded.TestRunner === 'function'
    );
}

function hooksOf(loaded: unknown): Hooks {
    if (!isHooks(loaded)) {
        throw invariant('vitest carries no onTestFinished or TestRunner');
    }
    return loaded;
}

// invariant: the specifications run on Vitest alone, so `bun test` loads no `vitest` here, and a scratch directory there lives until the system clears its temporary folder.
const vitest = testRunner === 'vitest' ? hooksOf(esModule('vitest')) : undefined;

/** Removed after the test's `afterEach`; outside a test or under `test.concurrent` it lives until the run's root is removed. */
export function scratchDirectory(prefix: string): string {
    const directory = mkdtempSync(resolve(tmpdir(), prefix));
    const current = vitest?.TestRunner.getCurrentTest();
    if (vitest === undefined || current === undefined || current.concurrent === true) {
        return directory;
    }
    vitest.onTestFinished(() => {
        rmSync(directory, { force: true, recursive: true });
    });
    return directory;
}
