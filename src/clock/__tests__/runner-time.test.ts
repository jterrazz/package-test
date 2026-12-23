import { describe, expect, test, vi } from 'vitest';

import { timeOf } from '../runner-time.js';

describe('timeOf', () => {
    test('timeOf — the runner named — holds time through that runner’s own module, and never through the other’s', () => {
        // Given - the time of a Vitest run, pinned
        const time = timeOf('vitest');
        time.pinCalendar(new Date('2026-03-04T09:30:00Z'));
        const pinned = vi.isFakeTimers();
        time.release();

        // Then - Vitest's own timers held it, and the time of a bun test run asks for bun:test, which Node does not carry
        expect(pinned).toBe(true);
        expect(() => timeOf('bun')).toThrow("Cannot find module 'bun:test'");
    });
});
