import { alertdialog, button, component, dialog, within } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { ConfirmSheet } from './confirm-sheet.js';

describe('ConfirmSheet', () => {
    test('names the alertdialog a destructive action opens, and sees it leave', async () => {
        // Given - a delete button whose confirmation is asked in an alertdialog, then cancelled
        const result = await component.render(<ConfirmSheet />, async (visitor) => {
            await visitor.gone(alertdialog());
            await visitor.click(button('Delete machine'));
            await visitor.see(alertdialog('Delete machine?'));
            await visitor.gone(dialog());
            await visitor.click(within(alertdialog('Delete machine?'), button('Cancel')));
            await visitor.gone(alertdialog('Delete machine?'));
        });

        // Then - the role is its own, never a dialog's, and the cancelled sheet left the outline
        expect(result.tree.text).not.toContain('alertdialog');
        expect(result.errors.text).toBe('');
    });
});
