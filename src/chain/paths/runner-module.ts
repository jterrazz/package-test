import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export type Runner = 'bun' | 'vitest';

// outside: the global every Vitest worker holds its state in, in each of its pools; `bun test` leaves no mark of its own on the scope.
const VITEST_WORKER = '__vitest_worker__';

/** The runner of a process's tests, read off its global scope: Vitest where a Vitest worker left its state, on Node or on Bun, and `bun test` on any other Bun. */
export function runnerOf(scope: object): Runner {
    return 'Bun' in scope && !(VITEST_WORKER in scope) ? 'bun' : 'vitest';
}

// invariant: read off the scope, never off the environment: a `bun test` a Vitest run spawns inherits its `VITEST`.
/** The runner of this process's tests. */
export const testRunner: Runner = runnerOf(globalThis);

/** What `load` hands back under Vitest; under `bun test` it never runs. */
export function underVitest<Loaded>(runner: Runner, load: () => Loaded): Loaded | undefined {
    return runner === 'vitest' ? load() : undefined;
}

const load = createRequire(import.meta.url);

/** `bun:test`, under `bun test` alone. */
export function bunTestModule(): unknown {
    return load('bun:test');
}

// invariant: required at the file its import resolves to, never awaited: the same instance, and no top-level `await` to refuse a `require()` of this package.
export function vitestModule(): unknown {
    return load(fileURLToPath(import.meta.resolve('vitest')));
}

export function mockModule(): unknown {
    return load(fileURLToPath(import.meta.resolve('vitest-mock-extended')));
}
