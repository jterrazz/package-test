import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('no-status-only-test', () => {
    test('rejects a status alone or beside a presence check', async () => {
        // Given - the violation tree
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - each finding at its line and column, with its lesson
        expect(result.report).toMatch(`
            specs/api/events/events.test.ts:4:1  jterrazz(no-status-only-test)
                found: the test checks the HTTP status without checking the response content or its effect
                why: A test that checks an HTTP status must also check a value or an effect.
                fix: compare the whole response, \`\`expect(result.response).toMatch(\`HTTP/1.1 ...\`)\`\` (\`TEST_UPDATE=1\` fills an empty one), and keep the status probe beside it only if the status is the point
                read: docs/reference/linting.md#no-status-only-test
            specs/api/events/events.test.ts:12:1  jterrazz(no-status-only-test)
                found: the test checks the HTTP status without checking the response content or its effect
                why: A test that checks an HTTP status must also check a value or an effect.
                fix: compare the whole response, \`\`expect(result.response).toMatch(\`HTTP/1.1 ...\`)\`\` (\`TEST_UPDATE=1\` fills an empty one), and keep the status probe beside it only if the status is the point
                read: docs/reference/linting.md#no-status-only-test
            specs/api/events/events.test.ts:20:1  jterrazz(no-status-only-test)
                found: the test checks the HTTP status without checking the response content or its effect
                why: A test that checks an HTTP status must also check a value or an effect.
                fix: compare the whole response, \`\`expect(result.response).toMatch(\`HTTP/1.1 ...\`)\`\` (\`TEST_UPDATE=1\` fills an empty one), and keep the status probe beside it only if the status is the point
                read: docs/reference/linting.md#no-status-only-test
        `);
    });

    test('stays silent on a status probe beside a golden', async () => {
        // Given - the compliant tree
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });
});
