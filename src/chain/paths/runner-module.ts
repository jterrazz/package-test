import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { isRecord } from '../../../lint/kit/project/json-shape.js';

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

/** Whether a loaded module carries a function at each of `names`, the members its reader takes off it. */
export function carriesFunctions<Module>(
    loaded: unknown,
    names: readonly [keyof Module & string, ...(keyof Module & string)[]],
): loaded is Module {
    return isRecord(loaded) && names.every((name) => typeof loaded[name] === 'function');
}
