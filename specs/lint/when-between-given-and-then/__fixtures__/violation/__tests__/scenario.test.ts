import { describe, expect, test } from 'vitest';

import { scenario } from '../scenario.js';

describe('scenario', () => {
test('narrates the action before the setup', () => {
    // When - the scenario runs
    // Given - a scenario
    const value = scenario();
    // Then - it names itself
    expect(value).toBe('scenario');
});

test('narrates the action after the outcome', () => {
    // Given - a scenario
    const value = scenario();
    // Then - it names itself
    expect(value).toBe('scenario');
    // When - the scenario ran
});

test.each([1])(
    // Given - one account
    // Then - its owner is listed
    'lists the owner', () => {
        // When - the account opens
        expect(scenario()).toBe('scenario');
    },
);
});
