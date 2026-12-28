import { RuleTester } from 'oxlint/plugins-dev';
import { describe, expect, test, vi } from 'vitest';

import { ruleTester } from '../rule-tester.js';

const RULE = { create: () => ({}), meta: { messages: { found: 'found' } } };

function refusalFor(errors: unknown, index = 0): string {
    const invalid = { code: 'x', errors };
    const cases: unknown = {
        invalid: [
            ...Array.from({ length: index }, () => ({
                code: 'y',
                errors: [{ column: 0, line: 1 }],
            })),
            invalid,
        ],
        valid: [],
    };
    try {
        const tester = ruleTester();
        Reflect.apply(tester.run, tester, ['a-rule', RULE, cases]);
        return '';
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}

describe('ruleTester', () => {
    test('ruleTester — hands both supported factory shapes and their cases to oxlint', () => {
        // Given - a rule with a factory per file, and one with a single factory
        const tester = ruleTester();
        const run = vi.spyOn(RuleTester.prototype, 'run').mockReturnValue();
        const once = { createOnce: () => ({}) };
        const cases = { valid: ['x'], invalid: [] };

        // When - each suite is declared
        try {
            tester.run('per-file', RULE, cases);
            tester.run('once', once, cases);

            // Then - the names, rules and cases reach the runner in order
            expect(run.mock.calls).toStrictEqual([
                ['per-file', RULE, cases],
                ['once', once, cases],
            ]);
        } finally {
            run.mockRestore();
        }
    });

    test('ruleTester — refuses absent or non-callable factories', () => {
        // Given - no factory, or a name without an implementation
        const tester = ruleTester();
        const cases = { valid: [], invalid: [] };

        // Then - each is refused before a suite is declared
        const run = (rule: object) => () => {
            tester.run('unknown', rule, cases);
        };
        const message = 'the rule has no create or createOnce factory';
        expect(run({})).toThrow(message);
        expect(run({ create: 1 })).toThrow(message);
        expect(run({ createOnce: null })).toThrow(message);
    });

    test('ruleTester — refuses an invalid case that does not state where each error is reported, naming the case and the error', () => {
        // Given - errors as a count, none, and lists whose error lacks a line, a column, or is no object
        // Then - each refusal's finding, the case and the error named
        const findings = [
            refusalFor(1),
            refusalFor([]),
            refusalFor([{ column: 0, line: 1 }, { line: 1 }], 1),
            refusalFor([{ column: 0 }]),
            refusalFor([{ column: 0, line: '1' }]),
            refusalFor([{ column: '0', line: 1 }]),
            refusalFor([null]),
            refusalFor(['found']),
        ].map((message) => message.split('\n')[0]);
        expect(findings).toStrictEqual([
            'found: a-rule: invalid case 0, whose errors are a count',
            'found: a-rule: invalid case 0, which states no error',
            'found: a-rule: invalid case 1, whose error 1 states no line and column',
            'found: a-rule: invalid case 0, whose error 0 states no line and column',
            'found: a-rule: invalid case 0, whose error 0 states no line and column',
            'found: a-rule: invalid case 0, whose error 0 states no line and column',
            'found: a-rule: invalid case 0, whose error 0 states no line and column',
            'found: a-rule: invalid case 0, whose error 0 states no line and column',
        ]);
    });

    test('ruleTester — the refusal states the rule it holds a case to, and where it is read', () => {
        // Given - a case whose errors are a count
        const message = refusalFor(1);

        // Then - the whole refusal
        expect(message).toBe(
            [
                'found: a-rule: invalid case 0, whose errors are a count',
                'why: A rule proves where it reports, not only that it did: an error with no position passes for a report on any node.',
                'fix: state each error as an object carrying its `line` and `column`',
                'read: docs/guides/lint-specs.md#a-rule-alone-ruletester',
            ].join('\n'),
        );
    });
});
