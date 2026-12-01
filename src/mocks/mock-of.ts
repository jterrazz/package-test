import type { DeepMockProxy, mock, mockDeep, MockProxy } from 'vitest-mock-extended';

import { isRecord } from '../../lint/kit/project/json-shape.js';
import { esModule, testRunner } from '../chain/paths/runner-module.js';
import { invariant, refusal } from '../chain/refusals/refusal.js';

/** How much of the port the double answers for. */
export type MockOfOptions = {
    /** Deep by default: an unstubbed member hands back another double. `false` gives the flat proxy. */
    deep?: boolean;
};

type Doubles = { mock: typeof mock; mockDeep: typeof mockDeep };

function isDoubles(loaded: unknown): loaded is Doubles {
    return (
        isRecord(loaded) &&
        typeof loaded.mock === 'function' &&
        typeof loaded.mockDeep === 'function'
    );
}

function doublesOf(loaded: unknown): Doubles {
    if (!isDoubles(loaded)) {
        throw invariant('vitest-mock-extended carries no mock or mockDeep');
    }
    return loaded;
}

// invariant: vitest-mock-extended imports `vitest`, so `bun test` never loads it: there its deep double fails at the first stub of a nested member (Bun 1.4.5).
const extended = testRunner === 'vitest' ? doublesOf(esModule('vitest-mock-extended')) : undefined;

/** A typed double for an injected port, the doubles ladder's fourth rung (docs/concepts/conventions.md). */
export function mockOf<T extends object>(options: { deep: false }): MockProxy<T>;
export function mockOf<T extends object>(options?: MockOfOptions): DeepMockProxy<T>;
export function mockOf<T extends object>(options?: MockOfOptions): DeepMockProxy<T> | MockProxy<T> {
    if (extended === undefined) {
        throw new Error(
            refusal({
                fix: 'double each member the subject calls with the global `vi.fn()`',
                found: 'mockOf(), under bun test',
                read: 'docs/reference/time-and-doubles.md#mockof',
                why: 'mockOf() is built on vitest-mock-extended, which runs on Vitest alone.',
            }),
        );
    }
    return options?.deep === false ? extended.mock<T>() : extended.mockDeep<T>();
}

/** The factory's own shape, kept as a name so a consumer can annotate with it. */
export type MockPort = typeof mockOf;
