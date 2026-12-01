import { carriesFunctions, memberOf } from '../chain/paths/loaded-module.js';
import { invariant } from '../chain/refusals/refusal.js';
import type { TimePort } from './time.port.js';

type BunCalendar = { readonly setSystemTime: (now?: Date) => void };

type BunTimers = {
    readonly advanceTimersByTime: (ms: number) => void;
    readonly isFakeTimers: () => boolean;
    readonly useFakeTimers: () => void;
    readonly useRealTimers: () => void;
};

// invariant: Bun's `setSystemTime` pins `Date` and `Date.now` and leaves the scheduler real; `useFakeTimers()` resets `Date` to the real instant and freezes it, and `Date` stays frozen past `useRealTimers()` until `setSystemTime()` with no instant gives the real one back.
/** `bun:test`'s hold on time: `setSystemTime` for the calendar, its `vi` for the scheduler. */
export function bunTime(loaded: unknown): TimePort {
    const vi = memberOf(loaded, 'vi');
    if (
        !carriesFunctions<BunCalendar>(loaded, ['setSystemTime']) ||
        !carriesFunctions<BunTimers>(vi, [
            'advanceTimersByTime',
            'isFakeTimers',
            'useFakeTimers',
            'useRealTimers',
        ])
    ) {
        throw invariant('bun:test carries no setSystemTime, or its vi no fake timers');
    }
    const calendarOf = loaded;
    const timers = vi;
    let calendar = false;
    return {
        advance: async (ms) => {
            if (timers.isFakeTimers()) {
                timers.advanceTimersByTime(ms);
            } else {
                calendarOf.setSystemTime(new Date(Date.now() + ms));
            }
        },
        isPinned: () => calendar || timers.isFakeTimers(),
        pinCalendar: (now) => {
            calendar = true;
            calendarOf.setSystemTime(now);
        },
        pinScheduler: (now) => {
            timers.useFakeTimers();
            if (now !== undefined) {
                calendarOf.setSystemTime(now);
            }
        },
        release: () => {
            calendar = false;
            if (timers.isFakeTimers()) {
                timers.useRealTimers();
            }
            calendarOf.setSystemTime();
        },
    };
}
