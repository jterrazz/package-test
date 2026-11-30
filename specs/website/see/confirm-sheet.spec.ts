import { alertdialog, button, described, dialog, field, valued, within } from '@jterrazz/test';
import type { Target } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { website } from '../website.specification.js';

const sheetSays = (consequence: string): Target =>
    described(alertdialog('Delete machine?'), consequence);

// invariant: what building a target throws, or `built` when it builds.
function refusalOf(build: () => Target): string {
    try {
        build();
        return 'built';
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}

describe('confirm sheet', () => {
    test('names the alertdialog a destructive action opens, and sees it leave', async () => {
        // Given - a delete button whose confirmation is asked in an alertdialog, then cancelled
        const result = await website.visit('/confirm', async (visitor) => {
            await visitor.gone(alertdialog());
            await visitor.click(button('Delete machine'));
            await visitor.see(alertdialog('Delete machine?'));
            await visitor.gone(dialog());
            await visitor.click(within(alertdialog('Delete machine?'), button('Cancel')));
            await visitor.gone(alertdialog('Delete machine?'));
        });

        // Then - the role is its own, never a dialog's, and the page stayed silent
        expect(result.tree.text).not.toContain('alertdialog');
        expect(result.errors.text).toBe('');
    });

    test('says what the alertdialog is described as, which no accessibility tree carries', async () => {
        // Given - the sheet opened, read by the consequence its aria-describedby points at
        const result = await website.visit('/confirm', async (visitor) => {
            await visitor.click(button('Delete machine'));
            await visitor.see(sheetSays('Its disk and its snapshots are erased.'));
            await visitor.gone(sheetSays('Its disk is erased.'));
        });

        // Then - the tree names the sheet and shows the paragraph, never which element it describes
        expect(result.tree.text).toContain('alertdialog "Delete machine?"');
        expect(result.errors.text).toBe('');
    });

    test('refuses a target stating both a value and a description, in either order', () => {
        // Given - one field asked for two readings, built both ways round
        const refusals = [
            refusalOf(() => valued(described(field('Email'), 'b'), 'a')),
            refusalOf(() => described(valued(field('Email'), 'a'), 'b')),
        ];

        // Then - each is refused whole as it is built, before a verb could drop one reading
        const refused = [
            'found: field("Email") states both a value and a description',
            'why: A target states one reading: a verb waits for one condition, and would drop the other.',
            'fix: write two verbs, one reading each: see(valued(...)) and see(described(...))',
            'read: docs/reference/visitor.md#modifiers',
        ].join('\n');
        expect(refusals).toStrictEqual([refused, refused]);
    });
});
