import { describe, test } from 'vitest';

describe('scenario', () => {
test('is missing its Given marker', () => {
    // Then - only the outcome is documented
    build();
});

test('is missing its Then marker', () => {
    // Given - only the setup is documented
    build();
});

test('is missing both markers', () => {
    build();
});

test('leaves the expected outcome blank', () => {
    // Given - a widget
    const result = build();
    // Then -
    expect(result).toBe(true);
});
});
