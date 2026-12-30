import { ruleTester } from '@jterrazz/test';

import { markerOnOneLine } from '../marker-on-one-line.js';

const TEST_FILE = '/repo/src/domain/order.test.ts';

ruleTester().run('marker-on-one-line', markerOnOneLine, {
    invalid: [
        {
            name: 'The setup in a Jest render test occupies one line.',
            code: `test('shows the saved event', () => {
    // Given - a saved event
    // with an article
    const saved = eventWithArticle();
    // Then - its title is visible
    expect(title(saved)).toBe('Floods');
});`,
            errors: [{ column: 4, line: 2, messageId: 'wrapped' }],
            filename: '/repo/src/__tests__/event.render.tsx',
        },
        {
            name: 'A table follows the same one-line rule as its callback.',
            code: `test.each([1])(
    // Given - a paid order
    // with an address
    // Then - it leaves
    'ships', (order) => expect(ship(order)).toBe(true),
);`,
            errors: [{ column: 4, line: 2, messageId: 'wrapped' }],
            filename: TEST_FILE,
        },
        {
            name: 'The sentence wrapped onto a second comment line.',
            code: `test('ships', () => {
    // Given - a paid order, placed by a customer whose address
    // the warehouse can reach in one day
    const order = paid();
    // Then - it leaves the warehouse
    expect(ship(order)).toBe(true);
});`,
            errors: [{ column: 4, line: 2, messageId: 'wrapped' }],
            filename: TEST_FILE,
        },
        {
            name: 'Both markers wrapped: one report each.',
            code: `test('ships', () => {
    // Given - a paid order
    // placed yesterday
    const order = paid();
    // Then - it leaves
    // through the loading dock
    expect(ship(order)).toBe(true);
});`,
            errors: [
                { column: 4, line: 2, messageId: 'wrapped' },
                { column: 4, line: 5, messageId: 'wrapped' },
            ],
            filename: TEST_FILE,
        },
    ],
    valid: [
        {
            name: 'A block comment under a marker, and a marker trailing code above more code and its comment, are no wrap.',
            code: `test('ships', () => {
    // Given - a paid order
    /* the order comes from the fixture */
    run(); // Given - a paid order
    run(); // the same again
    expect(ship(order)).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            name: 'A call that is no test, a test with no callback, and production code are not judged.',
            code: `run(() => {
    // Given - a paid order
    // continued
});
test('ships');`,
            filename: TEST_FILE,
        },
        {
            code: `test('ships', () => {
    // Given - a paid order
    // continued
});`,
            filename: '/repo/src/domain/order.ts',
        },
        {
            name: 'One line each.',
            code: `test('ships', () => {
    // Given - a paid order
    const order = paid();
    // Then - it leaves the warehouse
    expect(ship(order)).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            name: 'A blank line makes the second comment a comment of its own.',
            code: `test('ships', () => {
    // Given - a paid order

    // the warehouse is open
    const order = paid();
    // Then - it leaves
    expect(ship(order)).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            name: 'A deeper indentation belongs to the block below, not to the marker.',
            code: `test('ships', () => {
    // Given - a paid order
        // the nested note
    const order = paid();
    // Then - it leaves
    expect(ship(order)).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            name: 'A suppression under a marker is an instruction to a tool, not a wrapped sentence: folding it into the marker would disable it.',
            code: `test('ships', () => {
    // Given - a paid order
    // oxlint-disable-next-line jterrazz/no-sleep -- the clock primitive under test
    const order = paid();
    // Then - it leaves
    expect(order).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            name: 'Two markers in a row are two sentences, not a wrap.',
            code: `test('ships', () => {
    // Given - a paid order
    // When - the warehouse picks it up
    const order = ship(paid());
    // Then - it leaves
    expect(order).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            name: "A formatter's directive is an instruction, and folding it in would turn it off — `-ignore` is the word every formatter uses.",
            code: `test('ships', () => {
    // Given - a table of orders
    // oxfmt-ignore
    const orders = [1, 2, 3];
    // Then - it leaves
    expect(ship(orders)).toBe(true);
});`,
            filename: TEST_FILE,
        },
        {
            code: `test('ships', () => {
    // Given - a table of orders
    // prettier-ignore
    const orders = [1, 2, 3];
    // Then - it leaves
    expect(ship(orders)).toBe(true);
});`,
            filename: TEST_FILE,
        },
    ],
});
