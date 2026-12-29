import { clock } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { scenario } from '../scenario.js';

describe('scenario', () => {
test('compares the subject with a second reading of the clock', () => {
    // Given - a scenario
    const value = scenario();
    // Then - the oracle samples the machine
    expect(value).toBe(Date.now());
});
test('uses a fresh identifier while the date is fixed', () => {
    // Given - only the calendar is fixed
    using _ = clock.at('2026-03-04T09:30:00Z');
    const value = scenario();
    // Then - the identifier is sampled on the spot
    expect(value).toBe(crypto.randomUUID());
});
test('compares against the machine date after passing an empty argument list', () => {
    // Given - the scheduler has no calendar start
    using _ = clock.run(...[]);
    const value = scenario();
    // Then - the date still comes from the machine
    expect(value).toBe(Date.now());
});
});
