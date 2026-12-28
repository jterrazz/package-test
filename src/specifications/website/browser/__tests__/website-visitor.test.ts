import { describe, expect, test, vi } from 'vitest';

import { valued } from '../../../../visitor/targets/modifiers.js';
import { field } from '../../../../visitor/targets/roles.js';
import type { Target } from '../../../../visitor/targets/target.js';
import { waitForValue } from '../website-visitor.js';

type Locator = Parameters<typeof waitForValue>[0];

function fieldHolding(value: null | string): Locator {
    const locator = {
        inputValue: async (): Promise<string> => {
            if (value === null) {
                throw new Error('locator.inputValue: Timeout exceeded');
            }
            return await Promise.resolve(value);
        },
    };
    return locator;
}

async function waited(value: null | string, target: Target, wanted: boolean): Promise<string> {
    const waiting = waitForValue(fieldHolding(value), target, wanted, 30);
    return await waiting
        .then(() => 'held')
        .catch((error: unknown) => (error instanceof Error ? error.message : ''));
}

const refused = (found: string): string =>
    [
        `found: ${found}`,
        'why: A verb waits for what it states to hold, within its budget, and never sleeps.',
        'fix: correct the value the scenario states, or what the page puts in the field',
        'read: docs/reference/visitor.md#see-and-gone-are-the-synchronization',
    ].join('\n');

describe('website-visitor', () => {
    test('waitForValue — bounds each read and hands a strict-mode ambiguity back to the caller', async () => {
        // Given - two fields answer the same target
        const failure = new Error('locator.inputValue: strict mode violation');
        const inputValue = vi.fn<Locator['inputValue']>().mockRejectedValue(failure);

        // When - the visitor asks for the field value
        const waiting = waitForValue({ inputValue }, valued(field('Email'), 'a'), true, 30);

        // Then - the first read has a deadline and the ambiguity is never retried
        await expect(waiting).rejects.toBe(failure);
        expect(inputValue.mock.calls).toStrictEqual([[{ timeout: 100 }]]);
    });

    test('waitForValue — a field read by its live value — answers once the value holds, and refuses within its budget when it never does', async () => {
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
            refused('field("Email") never held "b", it holds "a"'),
            refused('field("Email") still holds "a", it holds "a"'),
            refused('field("Email") never held "a" (it is not on the page)'),
        ]);
    });
});
