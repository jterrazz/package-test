import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('when-between-given-and-then', () => {
    test('accepts a When between Given and Then, and a test without one', async () => {
        // Given - the compliant tree
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });

    test('rejects a When written outside the two mandatory markers', async () => {
        // Given - the violation tree
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - each finding at its line and column, with its lesson
        expect(result.report).toMatch(`
            __tests__/scenario.test.ts:6:1  jterrazz(when-between-given-and-then)
                found: \`// When -\` written before \`// Given -\`
                why: Every optional \`// When -\` belongs after the setup and before the first \`// Then -\`.
                fix: move it above the action it narrates, between Given and Then, or delete it when the chain is the action
                read: docs/reference/linting.md#when-between-given-and-then
            __tests__/scenario.test.ts:14:1  jterrazz(when-between-given-and-then)
                found: \`// When -\` written after \`// Then -\`
                why: Every optional \`// When -\` belongs after the setup and before the first \`// Then -\`.
                fix: move it above the action it narrates, between Given and Then, or delete it when the chain is the action
                read: docs/reference/linting.md#when-between-given-and-then
            __tests__/scenario.test.ts:22:1  jterrazz(when-between-given-and-then)
                found: \`// When -\` written after \`// Then -\`
                why: Every optional \`// When -\` belongs after the setup and before the first \`// Then -\`.
                fix: move it above the action it narrates, between Given and Then, or delete it when the chain is the action
                read: docs/reference/linting.md#when-between-given-and-then
        `);
    });
});
