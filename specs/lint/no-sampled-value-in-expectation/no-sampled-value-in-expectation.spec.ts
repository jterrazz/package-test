import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('no-sampled-value-in-expectation', () => {
    test('accepts an oracle the test states', async () => {
        // Given - the compliant tree
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });

    test('rejects uncontrolled dates and random identifiers across clock scopes', async () => {
        // Given - the violation tree
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - each finding at its line and column, with its lesson
        expect(result.report).toMatch(`
            __tests__/scenario.test.ts:11:24  jterrazz(no-sampled-value-in-expectation)
                found: a sampled value under \`expect\`
                why: An expectation needs a repeatable value.
                fix: use a fixed expectation, a scoped \`using _ = clock.at(iso)\` for the date or a token such as \`match.uuid\` for a generated identifier
                read: docs/reference/linting.md#no-sampled-value-in-expectation
            __tests__/scenario.test.ts:18:24  jterrazz(no-sampled-value-in-expectation)
                found: a sampled value under \`expect\`
                why: An expectation needs a repeatable value.
                fix: use a fixed expectation, a scoped \`using _ = clock.at(iso)\` for the date or a token such as \`match.uuid\` for a generated identifier
                read: docs/reference/linting.md#no-sampled-value-in-expectation
            __tests__/scenario.test.ts:25:24  jterrazz(no-sampled-value-in-expectation)
                found: a sampled value under \`expect\`
                why: An expectation needs a repeatable value.
                fix: use a fixed expectation, a scoped \`using _ = clock.at(iso)\` for the date or a token such as \`match.uuid\` for a generated identifier
                read: docs/reference/linting.md#no-sampled-value-in-expectation
        `);
    });
});
