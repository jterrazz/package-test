import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint as onBun } from '../bun-preset-lint.specification.js';

describe('on-bun', () => {
    test('accepts a test file written with the globals bun test puts in scope', async () => {
        // Given - a module test that imports no runner
        const result = await onBun.fixture(directory('./__fixtures__/bun-compliant/')).run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });

    test('keeps the project’s own allow-list of modules on the test files of a bun project', async () => {
        // Given - a module test that doubles an allow-listed module, the allow-list stated as a project states it
        const result = await onBun
            .rules({
                'jterrazz/no-module-mock': [
                    'error',
                    {
                        modules: [
                            {
                                module: '@react-native-async-storage/async-storage',
                                reason: 'a native module no consumer can inject',
                            },
                        ],
                    },
                ],
            })
            .fixture(directory('./__fixtures__/bun-allow-listed/'))
            .run();

        // Then - nothing is reported
        expect(result.report).toMatch('');
    });

    test('holds a test file run by bun test to every rule a test file run by vitest is held to', async () => {
        // Given - a test file that imports bun:test and vitest, nests two describes, focuses a test, snapshots, freezes time and doubles a module under both names, and asserts nothing in a test
        const result = await onBun.fixture(directory('./__fixtures__/bun-violation/')).run();

        // Then - each rule answers where it does under vitest, and each runner import is refused once
        expect(result.report).toMatch(`
            src/__tests__/widget.test.ts:1:22  architecture(no-second-test-runtime-runner)
                found: \`src/__tests__/widget.test.ts\` imports \`bun:test\`
                why: A test file imports no second test runtime: \`@testing-library/*\`, \`happy-dom\`, \`jsdom\`, \`vitest/browser\`, \`vitest-browser-*\`, \`@vitest/browser*\`, \`msw\`, \`msw/*\`, \`nock\`, \`sinon\`, \`vitest-mock-extended\`, \`jest\`, \`@jest/*\`, \`mockdate\`, \`playwright\`, \`playwright-core\`, \`@playwright/test\`, \`webdriverio\` and \`appium\` are errors, one layer per seam (\`no-second-test-runtime-<seam>\`), each named with what replaces it; \`react-dom/server\` is one too, in the \`module\` role alone.
                fix: \`bun test\` puts \`describe\`, \`test\`, \`expect\` and \`vi\` in scope of a test file: write them with no import, since a \`bun:test\` import takes those globals away and no rule reads a call it brings
                read: docs/reference/linting.md#no-second-test-runtime
            src/__tests__/widget.test.ts:2:22  architecture(no-second-test-runtime-runner)
                found: \`src/__tests__/widget.test.ts\` imports \`vitest/browser\`
                why: A test file imports no second test runtime: \`@testing-library/*\`, \`happy-dom\`, \`jsdom\`, \`vitest/browser\`, \`vitest-browser-*\`, \`@vitest/browser*\`, \`msw\`, \`msw/*\`, \`nock\`, \`sinon\`, \`vitest-mock-extended\`, \`jest\`, \`@jest/*\`, \`mockdate\`, \`playwright\`, \`playwright-core\`, \`@playwright/test\`, \`webdriverio\` and \`appium\` are errors, one layer per seam (\`no-second-test-runtime-<seam>\`), each named with what replaces it; \`react-dom/server\` is one too, in the \`module\` role alone.
                fix: \`bun test\` puts \`describe\`, \`test\`, \`expect\` and \`vi\` in scope of a test file: write them with no import, since a \`bun:test\` import takes those globals away and no rule reads a call it brings
                read: docs/reference/linting.md#no-second-test-runtime
            src/__tests__/widget.test.ts:7:5  jterrazz(given-in-the-test)
                found: \`beforeEach\` moves the Given out of the tests
                why: A \`beforeEach\`/\`beforeAll\` in a test file is an error: the Given is built in the test.
                fix: write the Given in each test: a shared value is a function each test calls, and \`clock.at()\` restores itself
                read: docs/reference/linting.md#given-in-the-test
            src/__tests__/widget.test.ts:10:5  jterrazz(given-in-the-test)
                found: \`beforeEach\` moves the Given out of the tests
                why: A \`beforeEach\`/\`beforeAll\` in a test file is an error: the Given is built in the test.
                fix: write the Given in each test: a shared value is a function each test calls, and \`clock.at()\` restores itself
                read: docs/reference/linting.md#given-in-the-test
            src/__tests__/widget.test.ts:10:5  vitest(no-duplicate-hooks)
                Duplicate "beforeEach" in describe block.
            src/__tests__/widget.test.ts:14:5  vitest(max-nested-describe)
                Enforces a maximum depth to nested describe calls.
            src/__tests__/widget.test.ts:15:14  vitest(no-focused-tests)
                Unexpected focused test.
            src/__tests__/widget.test.ts:15:19  vitest(prefer-lowercase-title)
                Enforce lowercase test names
            src/__tests__/widget.test.ts:17:16  vitest(no-restricted-vi-methods)
                \`vi.useFakeTimers\` gives way to \`clock.at(iso)\` and \`clock.advance(ms)\`.
            src/__tests__/widget.test.ts:18:13  eslint(no-restricted-globals)
                Unexpected use of 'jest'. \`jest\` is a second name for what \`vi\` holds, and no rule reads it: write \`vi.fn()\`, \`vi.spyOn()\`, and take time from \`clock.at(iso)\`.
            src/__tests__/widget.test.ts:18:18  vitest(no-restricted-vi-methods)
                \`vi.useFakeTimers\` gives way to \`clock.at(iso)\` and \`clock.advance(ms)\`.
            src/__tests__/widget.test.ts:19:13  jterrazz(no-module-mock)
                found: \`vi.mock\` doubles a module for every importer
                why: A test doubles a PORT, never a module: \`vi.mock\`/\`vi.doMock\`, \`jest.mock\`/\`jest.doMock\` or \`mock.module\` of a specifier outside the \`modules\` allow-list (each entry \`{ module, reason }\`, and an entry with no reason clears nothing), a \`__mocks__/\` directory, and, in a \`module\`-role test, importing a data asset (\`.json\`, \`.sql\`, \`.yaml\`, ...) are all errors, a JSON file imported \`with { type: 'json' }\` excepted: it is data the product reads as it does, not a mock.
                fix: double the port instead (\`vi.fn()\`, \`vi.spyOn\`), or put a native module no consumer can inject on the \`modules\` allow-list: \`{ module, reason }\`
                read: docs/reference/linting.md#no-module-mock
            src/__tests__/widget.test.ts:20:13  eslint(no-restricted-globals)
                Unexpected use of 'jest'. \`jest\` is a second name for what \`vi\` holds, and no rule reads it: write \`vi.fn()\`, \`vi.spyOn()\`, and take time from \`clock.at(iso)\`.
            src/__tests__/widget.test.ts:20:13  jterrazz(no-module-mock)
                found: \`jest.mock\` doubles a module for every importer
                why: A test doubles a PORT, never a module: \`vi.mock\`/\`vi.doMock\`, \`jest.mock\`/\`jest.doMock\` or \`mock.module\` of a specifier outside the \`modules\` allow-list (each entry \`{ module, reason }\`, and an entry with no reason clears nothing), a \`__mocks__/\` directory, and, in a \`module\`-role test, importing a data asset (\`.json\`, \`.sql\`, \`.yaml\`, ...) are all errors, a JSON file imported \`with { type: 'json' }\` excepted: it is data the product reads as it does, not a mock.
                fix: double the port instead (\`vi.fn()\`, \`vi.spyOn\`), or put a native module no consumer can inject on the \`modules\` allow-list: \`{ module, reason }\`
                read: docs/reference/linting.md#no-module-mock
            src/__tests__/widget.test.ts:23:32  vitest(no-restricted-matchers)
                Use of \`toMatchSnapshot\` is disallowed
            src/__tests__/widget.test.ts:27:9  jterrazz(given-and-then-markers-present)
                found: the test has no \`// Then -\` marker
                why: Every test carries \`// Given -\` then \`// Then -\` (both, in that order); a Given declared after a Then is an error.
                fix: write \`// Then - <a sentence about the subject>\`; every test carries a Given, then a Then
                read: docs/reference/linting.md#given-and-then-markers-present
            src/__tests__/widget.test.ts:27:9  vitest(expect-expect)
                Test has no assertions
            src/__tests__/widget.test.ts:32:9  vitest(no-disabled-tests)
                Disabled test
            src/__tests__/widget.test.ts:32:19  vitest(no-identical-title)
                Test title is used multiple times in the same describe block.
        `);
    });
});
