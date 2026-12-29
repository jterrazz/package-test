import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('given-and-then-markers-present', () => {
    test('accepts both markers, optional When, and skipIf wrappers', async () => {
        // Given - the compliant tree
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });

    test('rejects Given declared after Then', async () => {
        // Given - the position tree
        const result = await lint.fixture(directory('./__fixtures__/position/')).run();

        // Then - each finding at its line and column, with its lesson
        expect(result.report).toMatch(`
            __tests__/scenario.test.ts:13:1  jterrazz(given-and-then-markers-present)
                found: the test has no \`// Then -\` marker
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: write \`// Then - <a sentence about the subject>\`; every test carries a Given, then a Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:15:1  jterrazz(given-and-then-markers-present)
                found: \`// Given -\` written after \`// Then -\`
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: move the Given marker above the setup it narrates, before the Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:21:1  jterrazz(given-and-then-markers-present)
                found: \`// Given -\` written after \`// Then -\`
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: move the Given marker above the setup it narrates, before the Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:27:1  jterrazz(given-and-then-markers-present)
                found: all assertions precede the \`// Then -\` marker
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: keep setup preconditions with Given and put the outcome marker above the checks that prove it
                read: docs/reference/linting.md#given-and-then-markers-present
        `);
    });

    test('rejects missing markers and empty descriptions', async () => {
        // Given - the violation tree
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - each finding at its line and column, with its lesson
        expect(result.report).toMatch(`
            __tests__/scenario.test.ts:4:1  jterrazz(given-and-then-markers-present)
                found: the test has no \`// Given -\` marker
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: write \`// Given - <a sentence about the subject>\`; every test carries a Given, then a Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:9:1  jterrazz(given-and-then-markers-present)
                found: the test has no \`// Then -\` marker
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: write \`// Then - <a sentence about the subject>\`; every test carries a Given, then a Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:14:1  jterrazz(given-and-then-markers-present)
                found: the test has no \`// Given -\` marker
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: write \`// Given - <a sentence about the subject>\`; every test carries a Given, then a Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:14:1  jterrazz(given-and-then-markers-present)
                found: the test has no \`// Then -\` marker
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: write \`// Then - <a sentence about the subject>\`; every test carries a Given, then a Then
                read: docs/reference/linting.md#given-and-then-markers-present
            __tests__/scenario.test.ts:21:5  jterrazz(given-and-then-markers-present)
                found: the \`// Then -\` marker has no description
                why: Every test describes its starting condition with \`// Given -\` and its outcome with \`// Then -\`.
                fix: name the condition, action or outcome a reader should understand
                read: docs/reference/linting.md#given-and-then-markers-present
        `);
    });
});
