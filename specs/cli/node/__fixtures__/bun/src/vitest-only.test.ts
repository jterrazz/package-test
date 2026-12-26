import { mockOf, ruleTester } from '@jterrazz/test';

describe('the Vitest-only helpers under bun test', () => {
    test('the entry required no vitest and no vitest-mock-extended', () => {
        const required = Object.keys(require.cache).filter((path) =>
            /[/\\]node_modules[/\\](?:vitest|vitest-mock-extended)[/\\]/u.test(path),
        );
        expect(required).toStrictEqual([]);
    });

    test('mockOf is refused, naming the double this runner offers', () => {
        expect(() => mockOf()).toThrow('fix: double each member the subject calls with the global `vi.fn()`');
    });

    test('ruleTester is refused, naming the runner it needs', () => {
        expect(() => ruleTester()).toThrow('why: ruleTester() declares its cases with Vitest, which `bun test` does not run.');
    });
});
