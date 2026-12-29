import { mockOf } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { candidatesOf, shortened } from '../candidates.js';

describe('candidates', () => {
    test('candidatesOf — counts the whole list without reading beyond the requested sample', () => {
        // Given - the second control is counted but its attributes cannot be read
        const first = mockOf<Element>({ deep: false });
        Object.assign(first, { parentElement: null, tagName: 'BUTTON', textContent: 'Book' });
        first.getAttribute.mockReturnValue(null);
        const next = mockOf<Element>({ deep: false });
        next.getAttribute.mockImplementation(() => {
            throw new Error('Read beyond the sample');
        });

        // When - the caller asks for just the first example
        const sample = candidatesOf([first, next], { landmarks: 'nav', limit: 1, textLength: 80 });

        // Then - both controls count and the first one alone supplies the example
        expect(sample).toStrictEqual({
            total: 2,
            matches: [
                {
                    accessibleName: undefined,
                    context: undefined,
                    contextName: undefined,
                    detail: undefined,
                    tag: 'button',
                    text: 'Book',
                },
            ],
        });
    });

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
