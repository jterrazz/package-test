import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// invariant: read off the runtime, never off the environment: a `bun test` a Vitest run spawns inherits its `VITEST`, and Vitest runs on Node, which this package's engines name.
/** The runner of this process's tests: `bun test` under Bun, Vitest under Node. */
export const testRunner: 'bun' | 'vitest' = 'Bun' in globalThis ? 'bun' : 'vitest';

const load = createRequire(import.meta.url);

/** `bun:test`, under Bun alone. */
export function bunTestModule(): unknown {
    return load('bun:test');
}

// invariant: required at the file its import resolves to, never awaited: the same instance, and no top-level `await` to refuse a `require()` of this package.
export function esModule(specifier: string): unknown {
    return load(fileURLToPath(import.meta.resolve(specifier)));
}
