import { mockOf, ruleTester } from '@jterrazz/test';

describe('the Vitest-only helpers under bun test', () => {
    test('mockOf is refused, naming the double this runner offers', () => {
        expect(() => mockOf()).toThrow('fix: double each member the subject calls with the global `vi.fn()`');
    });

    test('ruleTester is refused, naming the runner it needs', () => {
        expect(() => ruleTester()).toThrow("why: oxlint's RuleTester parses on Node alone, and refuses Bun's runtime.");
    });
});
