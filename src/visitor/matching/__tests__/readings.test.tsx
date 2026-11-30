import { describe, expect, test } from 'vitest';

import { descriptionOf, valueOf } from '../readings.js';

function nodeOf(html: string, selector: string): Element {
    document.body.innerHTML = html;
    const node = document.querySelector(selector);
    if (node === null) {
        throw new Error(`no ${selector} in the markup`);
    }
    return node;
}

describe('readings', () => {
    test('valueOf — reads the live value of an input, a select and a textarea, and of nothing else', () => {
        // Given - three fields whose value moved after their markup, and a paragraph
        document.body.innerHTML =
            '<input value="old"><select><option>a</option><option>b</option></select><textarea>old</textarea><p>text</p>';
        const [input, select, area, paragraph] = [
            ...document.body.querySelectorAll('input, select, textarea, p'),
        ];
        for (const field of [input, select, area]) {
            if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
                field.value = 'typed';
            } else if (field instanceof HTMLSelectElement) {
                field.value = 'b';
            }
        }

        // Then - each field answers what it holds now, the paragraph and no element answer nothing
        expect(
            [input, select, area, paragraph]
                .map((node) => valueOf(node ?? null))
                .concat(valueOf(null)),
        ).toStrictEqual(['typed', 'b', 'typed', undefined, undefined]);
    });

    test('descriptionOf — reads what aria-describedby points at, in its order, whitespace-collapsed', () => {
        // Given - a sheet described by two paragraphs, named in reverse order, one of them hidden
        const node = nodeOf(
            '<div role="alertdialog" aria-describedby="  second  first missing"><p id="first"> Its disk\n is erased. </p><p id="second" hidden>Deleting is final.</p></div>',
            'div',
        );

        // Then - the description follows the references, skips the one that is not there, and keeps the hidden one
        expect(descriptionOf(node)).toBe('Deleting is final. Its disk is erased.');
    });

    test('descriptionOf — takes a referenced element by its aria-label before its text', () => {
        // Given - a button described by a hint whose label overrides its text
        const node = nodeOf(
            '<button aria-describedby="hint">Delete</button><span id="hint" aria-label="Erases the disk">!</span>',
            'button',
        );

        // Then - the hint is read by its label
        expect(descriptionOf(node)).toBe('Erases the disk');
    });

    test('descriptionOf — follows an id no CSS selector could spell bare, as React useId writes them', () => {
        // Given - a sheet described by a paragraph whose id carries colons
        const node = nodeOf(
            '<div role="alertdialog" aria-describedby=":r1:"><p id=":r1:">Its disk is erased.</p></div>',
            'div',
        );

        // Then - the reference resolves instead of throwing on the selector
        expect(descriptionOf(node)).toBe('Its disk is erased.');
    });

    test('descriptionOf — answers an empty description for an element that points at nothing', () => {
        // Given - one element with no reference, one whose label is blank and text is not
        const bare = nodeOf('<button>Delete</button>', 'button');
        const blank = nodeOf(
            '<button aria-describedby="hint">Delete</button><span id="hint" aria-label=" ">Final</span>',
            'button',
        );

        // Then - nothing referenced is an empty description, a blank label falls back to the text, and no element has none
        expect([descriptionOf(bare), descriptionOf(blank), descriptionOf(null)]).toStrictEqual([
            '',
            'Final',
            null,
        ]);
    });

    test('descriptionOf — resolves its references inside the shadow root that holds it', () => {
        // Given - a described button inside a shadow root, its hint beside it
        const host = nodeOf('<div id="host"></div><p id="hint">Outside</p>', '#host');
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<button aria-describedby="hint">Delete</button><p id="hint">Inside</p>';
        const button = shadow.querySelector('button');

        // Then - the reference resolves in the shadow tree, not the document
        expect(button === null ? 'no button' : descriptionOf(button)).toBe('Inside');
    });
});
