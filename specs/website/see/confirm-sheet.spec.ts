import { alertdialog, button, dialog, within } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { website } from '../website.specification.js';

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
});
