import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('no-self-comparison', () => {
    test('rejects a title compared with itself', async () => {
        // Given - an expected title taken from the very reply being tested
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - the report identifies the comparison that survives a wrong title
        expect(result.report).toMatch(`
            __tests__/title.test.ts:10:9  jterrazz(no-self-comparison)
                found: the assertion compares \`posts[0]?.title\` with itself
                why: An equality assertion needs an independent expectation.
                fix: give the expected value independently, or save the earlier observation before changing it
                read: docs/reference/linting.md#no-self-comparison
        `);
    });

    test('accepts a title compared with the saved value', async () => {
        // Given - the editor asked for a particular title
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - a comparison with an independent expectation is accepted
        expect(result.report).toMatch('');
    });
});
