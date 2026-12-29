import { describe, expect, test } from 'vitest';

import { scenario } from '../scenario.js';

function readTitle() {
    // Given - the archived scenario
    const title = scenario();

    // Then - the supplied title survives
    expect(title).toBe('scenario');
}

describe('scenario', () => {
test('reads the archived title', readTitle);

test('carries both markers', () => {
    // Given - a widget
    // Then - it works
    expect(build()).toBe(true);
});

test('may add an optional When', () => {
    // Given - a widget
    // When - the build runs
    // Then - it works
    expect(build()).toBe(true);
});

test.skipIf(process.platform === 'win32')('is enforced through skipIf wrappers too', () => {
    // Given - a posix-only widget
    // Then - it works
    expect(build()).toBe(true);
});
});
