import { describe, expect, test, vi } from 'vitest';

import { bunTestModule, esModule, runnerOf, testRunner, underVitest } from '../runner-module.js';

describe('runner-module', () => {
    test('runner module — under Node — names Vitest, and loads the very vitest an import yields, never bun:test', () => {
        // Given - this process, run by Vitest on Node
        const loaded = esModule('vitest');

        // Then - the runner is named, the instance is the imported one, and bun:test is not there to load
        expect(testRunner).toBe('vitest');
        expect(loaded).toHaveProperty('vi', vi);
        expect(() => bunTestModule()).toThrow("Cannot find module 'bun:test'");
    });

    test('runner module — on either runner — reads bun test off a scope that carries Bun, and loads under Vitest alone', () => {
        // Given - the scope of each runtime, and a load that records it ran
        const load = vi.fn<() => string>(() => 'loaded');
        const runners = [runnerOf({ Bun: {} }), runnerOf({})];

        // Then - each scope names its runner, and only Vitest's load ran
        expect(runners).toStrictEqual(['bun', 'vitest']);
        expect(underVitest('bun', load)).toBeUndefined();
        expect(load).not.toHaveBeenCalled();
        expect(underVitest('vitest', load)).toBe('loaded');
    });
});
