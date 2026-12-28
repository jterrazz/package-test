import { describe, expect, test, vi } from 'vitest';

import {
    bunTestModule,
    runnerOf,
    testRunner,
    underVitest,
    vitestModule,
} from '../runner-module.js';

describe('runner-module', () => {
    test('runner module — under Node — names Vitest, and loads the very vitest an import yields, never bun:test', () => {
        // Given - this process, run by Vitest on Node
        const loaded = vitestModule();

        // Then - the runner is named, the instance is the imported one, and bun:test is not there to load
        expect(testRunner).toBe('vitest');
        expect(loaded).toHaveProperty('vi', vi);
        expect(() => bunTestModule()).toThrow("Cannot find module 'bun:test'");
    });

    test('runner module — on either runner — reads the runner off its mark and never off the runtime, and loads under Vitest alone', () => {
        // Given - the scope of bun test, of Vitest on Bun, of Vitest on Node and of Node outside a run, and a load that records it ran
        const load = vi.fn<() => string>(() => 'loaded');
        const runners = [
            runnerOf({ Bun: {} }),
            runnerOf({ __vitest_worker__: {}, Bun: {} }),
            runnerOf({ __vitest_worker__: {} }),
            runnerOf({}),
        ];

        // Then - Bun alone is bun test, a Vitest worker is Vitest on either runtime, and only Vitest's load ran
        expect(runners).toStrictEqual(['bun', 'vitest', 'vitest', 'vitest']);
        expect(underVitest('bun', load)).toBeUndefined();
        expect(load).not.toHaveBeenCalled();
        expect(underVitest('vitest', load)).toBe('loaded');
    });
});
