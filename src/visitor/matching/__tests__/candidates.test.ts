import { describe, expect, test } from 'vitest';

import { shortened } from '../candidates.js';

describe('candidates', () => {
    test('shortened — collapses whitespace so a candidate reads on one line', () => {
        // Given - a text broken across lines by its markup
        const text = '  Read\n   the   Articles  ';

        // Then - one space between words, none around them
        expect(shortened(text)).toBe('Read the Articles');
    });

    test('shortened — keeps the first 80 characters after collapsing whitespace', () => {
        // Given - the order number ends at column 80 once its label fits on one line
        const text = `   ${'Item '.repeat(14)}\n Order   1234 extra`;

        // Then - the last digit is visible and the suffix is omitted
        expect(shortened(text)).toBe(`${'Item '.repeat(14)}Order 1234`);
    });
});
