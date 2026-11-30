import { describe, expect, test } from 'vitest';

import { described, valued } from '../../../../visitor/targets/modifiers.js';
import { alertdialog, field } from '../../../../visitor/targets/roles.js';
import type { Target } from '../../../../visitor/targets/target.js';
import { waitForReading } from '../website-visitor.js';

type Locator = Parameters<typeof waitForReading>[0];

// invariant: only the read the target states answers; the other times out, as on an element that is not there.
function elementReading(reading: null | string, target: Target): Locator {
    const answer = (answers: boolean) => async (): Promise<string> => {
        if (reading === null || !answers) {
            throw new Error('locator: Timeout exceeded');
        }
        return await Promise.resolve(reading);
    };
    const describedTarget = target.description !== undefined;
    const locator = { evaluate: answer(describedTarget), inputValue: answer(!describedTarget) };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the poll reads a field's value or an element's description and nothing else of a locator
    return locator as unknown as Locator;
}

async function waited(reading: null | string, target: Target, wanted: boolean): Promise<string> {
    const waiting = waitForReading(elementReading(reading, target), target, wanted, 30);
    return await waiting.then(
        () => 'held',
        (error: unknown) => (error instanceof Error ? error.message : ''),
    );
}

// invariant: records the options of every read, and answers each with Playwright's strict-mode error.
function ambiguousElement(reads: unknown[]): Locator {
    const answer = async (...args: unknown[]): Promise<string> => {
        reads.push(args.at(-1));
        return await Promise.reject(new Error('locator: strict mode violation: 2 elements'));
    };
    const locator = { evaluate: answer, inputValue: answer };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the poll reads a field's value or an element's description and nothing else of a locator
    return locator as unknown as Locator;
}

const refused = (found: string, fix: string): string =>
    [
        `found: ${found}`,
        'why: A verb waits for what it states to hold, within its budget, and never sleeps.',
        `fix: ${fix}`,
        'read: docs/reference/visitor.md#see-and-gone-are-the-synchronization',
    ].join('\n');

const VALUE_FIX = 'correct the value the scenario states, or what the page puts in the field';

const DESCRIPTION_FIX =
    'correct the description the scenario states, or what its aria-describedby points at';

describe('website-visitor', () => {
    test('waitForReading — a field read by its live value — answers once the value holds, and refuses within its budget when it never does', async () => {
        // Given - a field holding "a", and one not on the page
        const email = valued(field('Email'), 'a');
        const other = valued(field('Email'), 'b');

        // When - each verb waits on each, within 30 ms
        const outcomes = await Promise.all([
            waited('a', email, true),
            waited('a', other, false),
            waited(null, email, false),
            waited('a', other, true),
            waited('a', email, false),
            waited(null, email, true),
        ]);

        // Then - the three that hold answer, the three that never do are refused whole, naming what the field holds
        expect(outcomes).toStrictEqual([
            'held',
            'held',
            'held',
            refused('field("Email") never held "b", it holds "a"', VALUE_FIX),
            refused('field("Email") still holds "a", it holds "a"', VALUE_FIX),
            refused('field("Email") never held "a" (it is not on the page)', VALUE_FIX),
        ]);
    });

    test('waitForReading — an element read by its accessible description — answers once the description holds, and refuses within its budget when it never does', async () => {
        // Given - a sheet described as "Erased", and one not on the page
        const erased = described(alertdialog('Delete?'), 'Erased');
        const kept = described(alertdialog('Delete?'), 'Kept');

        // When - each verb waits on each, within 30 ms
        const outcomes = await Promise.all([
            waited('Erased', erased, true),
            waited('Erased', kept, false),
            waited(null, erased, false),
            waited('Erased', kept, true),
            waited('Erased', erased, false),
            waited(null, erased, true),
        ]);

        // Then - the three that hold answer, the three that never do are refused whole, naming what the element is described as
        expect(outcomes).toStrictEqual([
            'held',
            'held',
            'held',
            refused(
                'alertdialog("Delete?") was never described as "Kept", it is described as "Erased"',
                DESCRIPTION_FIX,
            ),
            refused(
                'alertdialog("Delete?") is still described as "Erased", it is described as "Erased"',
                DESCRIPTION_FIX,
            ),
            refused(
                'alertdialog("Delete?") was never described as "Erased" (it is not on the page)',
                DESCRIPTION_FIX,
            ),
        ]);
    });

    test('waitForReading — a read that matches several elements — is the ambiguity, never a wait, and each read is bounded by the poll', async () => {
        // Given - a value and a description each read off a target matching two elements
        const reads: unknown[] = [];
        const targets = [valued(field('Email'), 'a'), described(alertdialog(), 'Erased')];

        // When - each verb waits on each
        const outcomes = await Promise.all(
            targets.map(
                async (target) =>
                    await waitForReading(ambiguousElement(reads), target, true, 30_000).then(
                        () => 'held',
                        (error: unknown) => (error instanceof Error ? error.message : ''),
                    ),
            ),
        );

        // Then - the strict-mode error comes straight out, after one read each, bounded by the poll's interval
        expect({ outcomes, reads }).toStrictEqual({
            outcomes: [
                'locator: strict mode violation: 2 elements',
                'locator: strict mode violation: 2 elements',
            ],
            reads: [{ timeout: 100 }, { timeout: 100 }],
        });
    });
});
