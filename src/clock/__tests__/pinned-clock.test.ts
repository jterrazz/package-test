import { describe, expect, test } from 'vitest';

import { pinnedClock } from '../pinned-clock.js';
import type { TimePort } from '../time.port.js';

function recordedTime(pinned: boolean): { calls: string[]; time: TimePort } {
    const calls: string[] = [];
    let held = pinned;
    return {
        calls,
        time: {
            advance: async (ms) => {
                calls.push(`advance ${String(ms)}`);
                await Promise.resolve();
            },
            isPinned: () => held,
            pinCalendar: (now) => {
                held = true;
                calls.push(`calendar ${now.toISOString()}`);
            },
            pinScheduler: (now) => {
                held = true;
                calls.push(`scheduler ${now?.toISOString() ?? 'real'}`);
            },
            release: () => {
                held = false;
                calls.push('release');
            },
        },
    };
}

describe('pinnedClock', () => {
    test('pinned clock — over any runner — pins the calendar, then the scheduler, and releases each when its scope ends', async () => {
        // Given - a runner's hold on time, taken by each primitive in turn
        const { calls, time } = recordedTime(false);
        const clock = pinnedClock(time);
        {
            using _ = clock.at('2026-03-04T09:30:00Z');
            await clock.advance(60_000);
        }
        {
            using _ = clock.run('2026-03-04T09:30:00Z');
        }
        {
            using _ = clock.run();
        }

        // Then - the runner was asked for each pin, each move and each release, in order
        expect(calls).toStrictEqual([
            'calendar 2026-03-04T09:30:00.000Z',
            'advance 60000',
            'release',
            'scheduler 2026-03-04T09:30:00.000Z',
            'release',
            'scheduler real',
            'release',
        ]);
    });

    test('pinned clock — over any runner — refuses a second pin and an unpinned advance before asking the runner for anything', async () => {
        // Given - a runner that already holds a clock, and one that holds none
        const held = recordedTime(true);
        const free = recordedTime(false);

        // Then - each refusal names what was found, and neither runner was asked to pin or move
        expect(() => pinnedClock(held.time).at('2026-03-04T09:30:00Z')).toThrow(
            'found: clock.at(), and a clock is already pinned',
        );
        expect(() => pinnedClock(held.time).run()).toThrow(
            'found: clock.run(), and a clock is already pinned',
        );
        await expect(pinnedClock(free.time).advance(1000)).rejects.toThrow(
            'found: clock.advance(), and no clock is pinned',
        );
        expect(() => pinnedClock(free.time).run('yesterday')).toThrow(
            'found: clock.run("yesterday"), and "yesterday" is not an instant',
        );
        expect([...held.calls, ...free.calls]).toStrictEqual([]);
    });
});
