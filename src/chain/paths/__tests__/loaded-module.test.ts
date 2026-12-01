import { describe, expect, test, vi } from 'vitest';

import { carriesFunctions, memberOf } from '../loaded-module.js';

describe('loaded-module', () => {
    test('loaded module — carries the members its reader takes only when each is a function', () => {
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

    test('loaded module — hands a member over, and nothing from what is no module', () => {
        // Given - a module holding a member, and a value that is no module
        // Then - the member is handed over as it is, and no module has none
        expect(memberOf({ vi }, 'vi')).toBe(vi);
        expect(memberOf('vitest', 'length')).toBeUndefined();
    });
});
