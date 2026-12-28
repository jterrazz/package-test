import { createRequire } from 'node:module';
import type { RuleTester } from 'oxlint/plugins-dev';
import type { describe, it } from 'vitest';

import { isRecord } from '../../../lint/kit/project/json-shape.js';
import { carriesFunctions } from '../../chain/paths/loaded-module.js';
import { testRunner, underVitest, vitestModule } from '../../chain/paths/runner-module.js';
import { invariant, refusal } from '../../chain/refusals/refusal.js';

type Tester = typeof RuleTester;

type Declarations = { describe: typeof describe; it: typeof it };

function declarationsOf(loaded: unknown): Declarations {
    if (!carriesFunctions<Declarations>(loaded, ['describe', 'it'])) {
        throw invariant('vitest carries no describe or it');
    }
    return loaded;
}

// invariant: the cases are declared with Vitest, so `bun test` loads no `vitest` here.
const vitest = underVitest(testRunner, () => declarationsOf(vitestModule()));

// outside: `column` is 0-based, as oxlint's RuleTester reads it; the report a lint spec compares prints it 1-based, as the compiler does.
type PositionedError = RuleTester.Error & { column: number; line: number };

/** oxlint's test cases, each invalid one stating where every error it expects is reported. */
export type PositionedCases = {
    invalid: (Omit<RuleTester.InvalidTestCase, 'errors'> & { errors: PositionedError[] })[];
    valid: RuleTester.TestCases['valid'];
};

export type PositionedRuleTester = {
    run: (name: string, rule: object, cases: PositionedCases) => void;
};

const isPositioned = (entry: unknown): boolean =>
    isRecord(entry) && typeof entry.line === 'number' && typeof entry.column === 'number';

function unplacedOf(errors: unknown): null | string {
    if (!Array.isArray(errors)) {
        return 'whose errors are a count';
    }
    if (errors.length === 0) {
        return 'which states no error';
    }
    const unplaced = errors.findIndex((entry) => !isPositioned(entry));
    return unplaced === -1 ? null : `whose error ${String(unplaced)} states no line and column`;
}

function refuseUnpositioned(name: string, cases: PositionedCases): void {
    for (const [index, invalid] of cases.invalid.entries()) {
        const unplaced = unplacedOf(invalid.errors);
        if (unplaced !== null) {
            throw new Error(
                refusal({
                    fix: 'state each error as an object carrying its `line` and `column`',
                    found: `${name}: invalid case ${String(index)}, ${unplaced}`,
                    read: 'docs/guides/lint-specs.md#a-rule-alone-ruletester',
                    why: 'A rule proves where it reports, not only that it did: an error with no position passes for a report on any node.',
                }),
            );
        }
    }
}

function hasRuleFactory(rule: object): rule is Parameters<RuleTester['run']>[1] {
    return (
        ('create' in rule && typeof rule.create === 'function') ||
        ('createOnce' in rule && typeof rule.createOnce === 'function')
    );
}

function loadedTester(): Tester {
    const plugins: unknown = createRequire(import.meta.url)('oxlint/plugins-dev');
    if (!carriesFunctions<{ RuleTester: Tester }>(plugins, ['RuleTester'])) {
        throw invariant('oxlint/plugins-dev carries no RuleTester');
    }
    return plugins.RuleTester;
}

/** oxlint's `RuleTester`, declaring its suites and cases with vitest, refusing an invalid case that does not state where each error is reported. */
export function ruleTester(config?: RuleTester.Config): PositionedRuleTester {
    if (vitest === undefined) {
        throw new Error(
            refusal({
                fix: 'test the rule from a project run by Vitest, or through `specification.lint()` there',
                found: 'ruleTester(), under bun test',
                read: 'docs/guides/lint-specs.md#a-rule-alone-ruletester',
                why: 'ruleTester() declares its cases with Vitest, which `bun test` does not run.',
            }),
        );
    }
    const { describe: declareSuite, it: declareCase } = vitest;
    const Loaded = loadedTester();
    Loaded.describe = (name, body) => {
        declareSuite(name, body);
    };
    Loaded.it = (name, body) => {
        declareCase(name, body);
    };
    const tester = new Loaded(config);
    return {
        run: (name, rule, cases) => {
            refuseUnpositioned(name, cases);
            if (!hasRuleFactory(rule)) {
                throw invariant('the rule has no create or createOnce factory');
            }
            tester.run(name, rule, cases);
        },
    };
}
