import { describe, expect, test } from 'vitest';

import { scenario } from '../scenario.js';

describe('scenario', () => {
test('records only that something came back', () => {
    // Given - a scenario
    const value = scenario();
    // Then - the whole proof is an existence check
    expect(value).toBeDefined();
});

test('accepts any two defined fields', () => {
    // Given - a scenario
    const value = scenario();
    // Then - neither check names the expected content
    expect(value).toBeDefined();
    expect.soft(value).not.toBeNull();
});
});
