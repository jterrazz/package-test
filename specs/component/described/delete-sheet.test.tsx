import { alertdialog, component, described, field } from '@jterrazz/test';
import type { Target } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { DeleteSheet } from './delete-sheet.js';

const sheetSays = (consequence: string): Target =>
    described(alertdialog('Delete machine?'), consequence);

describe('DeleteSheet', () => {
    test('says what an alertdialog is described as, in both directions', async () => {
        // Given - a sheet whose consequence changes once the snapshots are kept
        const result = await component.render(<DeleteSheet />, async (visitor) => {
            await visitor.see(sheetSays('Its disk and its snapshots are erased.'));
            await visitor.check(field('Keep snapshots'));
            await visitor.gone(sheetSays('Its disk and its snapshots are erased.'));
            await visitor.see(sheetSays('Its disk is erased; its snapshots are kept.'));
        });

        // Then - the description is the paragraph aria-describedby points at, which the outline shows as text
        expect(result.tree.text).toContain('alertdialog "Delete machine?"');
        expect(result.errors.text).toBe('');
    });
});
