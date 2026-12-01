import { mock } from 'bun:test';
import { page } from 'vitest/browser';

import { widget } from '../widget.js';

describe('widget', () => {
    beforeEach(() => {
        widget();
    });
    beforeEach(() => {
        widget();
    });

    describe('nested', () => {
        test.only('Snapshots the widget', () => {
            // Given - a frozen clock, by each name a runner gives it
            vi.useFakeTimers();
            jest.useFakeTimers();
            vi.mock('../widget.js');
            jest.mock('../widget.js');

            // Then - the widget is what the snapshot says
            expect(mock(page)).toMatchSnapshot();
            expect(widget()).toBe('widget');
        });

        test('asserts nothing', () => {
            // Given - a widget
            widget();
        });

        test.skip('asserts nothing', () => {
            // Given - a widget
            // Then - it is a widget
            expect(widget()).toBe('widget');
        });
    });
});
