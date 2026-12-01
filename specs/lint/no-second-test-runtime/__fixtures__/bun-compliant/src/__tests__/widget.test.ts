import { widget } from '../widget.js';

describe('widget', () => {
    test('names itself', () => {
        // Given - a double that counts its calls
        const named = vi.fn(widget);

        // Then - the widget answers with its name, once
        expect(named()).toBe('widget');
        expect(named).toHaveBeenCalledTimes(1);
    });
});
