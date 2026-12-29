import { clock } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { scenario } from '../scenario.js';

describe('scenario', () => {
test('compares the subject with a pinned value', () => {
    // Given - a scenario
    const value = scenario();
    // Then - the oracle is a literal the test states
    expect(value).toBe('scenario');
});
test('checks the instant fixed by the scheduler', () => {
    // Given - the scheduler starts at a chosen instant
    using _ = clock.run('2026-03-04T09:30:00Z') satisfies Disposable;
    const value = { at: new Date('2026-03-04T09:30:00Z'), title: scenario() };
    // Then - the date and title match the record
    expect(value).toStrictEqual({ at: new Date(), title: 'scenario' });
});
});
