import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('no-existence-only-assertion', () => {
    test('accepts an assertion that says what came back', async () => {
        // Given - the compliant tree
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });

    test('rejects one or several existence checks without a value', async () => {
        // Given - the violation tree
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - each finding at its line and column, with its lesson
        expect(result.report).toMatch(`
            __tests__/scenario.test.ts:6:1  jterrazz(no-existence-only-assertion)
                found: the test checks only that a value exists or a call happened
                why: A test needs more than existence checks (\`toBeDefined\`, \`not.toBeNull\`, \`not.toBeUndefined\` or a bare \`toHaveBeenCalled\`).
                fix: assert the value itself: \`toBe\`/\`toStrictEqual\`, the whole result with \`toMatch\`, or the rows
                read: docs/reference/linting.md#no-existence-only-assertion
            __tests__/scenario.test.ts:13:1  jterrazz(no-existence-only-assertion)
                found: the test checks only that a value exists or a call happened
                why: A test needs more than existence checks (\`toBeDefined\`, \`not.toBeNull\`, \`not.toBeUndefined\` or a bare \`toHaveBeenCalled\`).
                fix: assert the value itself: \`toBe\`/\`toStrictEqual\`, the whole result with \`toMatch\`, or the rows
                read: docs/reference/linting.md#no-existence-only-assertion
        `);
    });
});
