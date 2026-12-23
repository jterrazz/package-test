import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export type Runner = 'bun' | 'vitest';

/** The runner of a process's tests, read off its global scope: `bun test` under Bun, Vitest under Node. */
export function runnerOf(scope: object): Runner {
    return 'Bun' in scope ? 'bun' : 'vitest';
}

// invariant: read off the runtime, never off the environment: a `bun test` a Vitest run spawns inherits its `VITEST`, and Vitest runs on Node, which this package's engines name.
/** The runner of this process's tests. */
export const testRunner: Runner = runnerOf(globalThis);

/** What `load` hands back under Vitest; under `bun test` it never runs. */
export function underVitest<Loaded>(runner: Runner, load: () => Loaded): Loaded | undefined {
    return runner === 'vitest' ? load() : undefined;
}

const load = createRequire(import.meta.url);

/** `bun:test`, under Bun alone. */
export function bunTestModule(): unknown {
    return load('bun:test');
}

// invariant: required at the file its import resolves to, never awaited: the same instance, and no top-level `await` to refuse a `require()` of this package.
export function esModule(specifier: string): unknown {
    return load(fileURLToPath(import.meta.resolve(specifier)));
}
