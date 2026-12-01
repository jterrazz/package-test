import { describe, expect, test, vi } from 'vitest';

import { bunTestModule, esModule, testRunner } from '../runner-module.js';

describe('runner-module', () => {
    test('runner module — under Node — names Vitest, and loads the very vitest an import yields, never bun:test', () => {
        // Given - this process, run by Vitest on Node
        const loaded = esModule('vitest');

        // Then - the runner is named, the instance is the imported one, and bun:test is not there to load
        expect(testRunner).toBe('vitest');
        expect(loaded).toHaveProperty('vi', vi);
        expect(() => bunTestModule()).toThrow("Cannot find module 'bun:test'");
    });
});
