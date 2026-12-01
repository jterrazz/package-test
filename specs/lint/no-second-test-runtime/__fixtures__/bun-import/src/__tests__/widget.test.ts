import { expect, test } from 'bun:test';

import { widget } from '../widget.js';

test('names itself', () => {
    // Given - a widget
    // Then - it answers with its name
    expect(widget()).toBe('widget');
});
