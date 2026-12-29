import { describe, expect, test } from 'vitest';

import { scenario } from '../scenario.js';

function readTitle() {
    // Given - the archived scenario
    const title = scenario();

    expect(title).toBe('scenario');
}

describe('scenario', () => {
test('reads the archived title', readTitle);

test('has Then before Given', () => {
    // Then - it works
    // Given - a thing
    expect(run()).toBe(true);
});

test('also orders Then before Given', () => {
    // Then - it still works
    // Given - another thing
    expect(run()).toBe(true);
});

test('describes an outcome too late', () => {
    // Given - a seeded page
    expect(run()).toBe(true);
    // Then - the first page opens
});
});
