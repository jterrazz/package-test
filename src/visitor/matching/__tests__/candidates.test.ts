import { mockOf } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { candidatesOf, shortened } from '../candidates.js';

function control(
    tagName: string,
    textContent: string,
    attributes: Record<string, string>,
): Element {
    const node = mockOf<Element>({ deep: false });
    Object.assign(node, { parentElement: null, tagName, textContent });
    node.getAttribute.mockImplementation((name) => attributes[name] ?? null);
    return node;
}

describe('candidates', () => {
    test('candidatesOf — counts the whole list without reading beyond the requested sample', () => {
        // Given - the second control is counted but its attributes cannot be read
        const first = control('BUTTON', 'Book', { 'aria-label': '   ' });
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

    test('candidatesOf — distinguishes a link from a button with the same sample text', () => {
        // Given - the link also has an anchor name and its text runs past the sample
        const link = control('A', '  Read\n  issue 42', {
            'aria-label': '  Read issue 42  ',
            href: '/issues/42',
            name: 'latest',
        });
        const button = control('BUTTON', 'Read issue', {
            'aria-label': ' Read issue ',
            name: 'query',
        });

        // When - each example has room for ten characters of text
        const sample = candidatesOf([link, button], { landmarks: 'nav', limit: 2, textLength: 10 });

        // Then - the URL takes precedence and only the distinct label adds information
        expect(sample.matches).toStrictEqual([
            {
                accessibleName: 'Read issue 42',
                context: undefined,
                contextName: undefined,
                detail: '/issues/42',
                tag: 'a',
                text: 'Read issue',
            },
            {
                accessibleName: undefined,
                context: undefined,
                contextName: undefined,
                detail: 'query',
                tag: 'button',
                text: 'Read issue',
            },
        ]);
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
