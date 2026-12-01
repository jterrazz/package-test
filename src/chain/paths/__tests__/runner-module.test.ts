import { describe, expect, test, vi } from 'vitest';

import { bunTestModule, carriesFunctions, esModule, testRunner } from '../runner-module.js';

describe('runner-module', () => {
    test('runner module — under Node — names Vitest, and loads the very vitest an import yields, never bun:test', () => {
        // Given - this process, run by Vitest on Node
        const loaded = esModule('vitest');

        // Then - the runner is named, the instance is the imported one, and bun:test is not there to load
        expect(testRunner).toBe('vitest');
        expect(loaded).toHaveProperty('vi', vi);
        expect(() => bunTestModule()).toThrow("Cannot find module 'bun:test'");
    });

    test('runner module — a loaded module — carries the members its reader takes only when each is a function', () => {
        // Given - a module with both members, one missing the second, one whose second is no function, and no module
        const names = ['describe', 'it'] as const;
        const verdicts = [
            { describe: () => undefined, it: () => undefined },
            { describe: () => undefined },
            { describe: () => undefined, it: 'it' },
            { describe: 'describe', it: () => undefined },
            null,
        ].map((loaded) => carriesFunctions<Record<(typeof names)[number], unknown>>(loaded, names));

        // Then - only the first carries them
        expect(verdicts).toStrictEqual([true, false, false, false, false]);
    });
});
