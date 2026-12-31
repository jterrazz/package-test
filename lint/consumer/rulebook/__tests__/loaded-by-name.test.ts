import { describe, expect, test } from 'vitest';

import { loadedByName } from '../loaded-by-name.js';

describe('loadedByName', () => {
    test('only explicit wrapper paths are entries, relative to their project root', () => {
        // Given - projects with and without a root and a wrapper
        const projects = {
            component: { root: 'apps/web', wrap: './tests/wrap.ts' },
            integration: { wrap: './setup.ts' },
            unit: { root: 'src' },
            other: null,
        };

        // Then - paths are normalized and missing projects contribute no entries
        expect(loadedByName({ projects })).toStrictEqual(['apps/web/tests/wrap.ts', 'setup.ts']);
        expect(loadedByName({})).toStrictEqual([]);
    });
});
