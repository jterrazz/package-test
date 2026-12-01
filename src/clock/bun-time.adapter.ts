import { isRecord } from '../../lint/kit/project/json-shape.js';
import { invariant } from '../chain/refusals/refusal.js';
import type { TimePort } from './time.port.js';

type BunTimers = {
    readonly setSystemTime: (now?: Date) => void;
    readonly vi: {
        readonly advanceTimersByTime: (ms: number) => void;
        readonly isFakeTimers: () => boolean;
        readonly useFakeTimers: () => void;
        readonly useRealTimers: () => void;
    };
};

const TIMERS = ['advanceTimersByTime', 'isFakeTimers', 'useFakeTimers', 'useRealTimers'];

function isBunTimers(loaded: unknown): loaded is BunTimers {
    if (!isRecord(loaded) || typeof loaded.setSystemTime !== 'function') {
        return false;
    }
    const { vi } = loaded;
    return isRecord(vi) && TIMERS.every((name) => typeof vi[name] === 'function');
}

// invariant: Bun's `setSystemTime` pins `Date` and `Date.now` and leaves the scheduler real; `useFakeTimers()` resets `Date` to the real instant and freezes it, and `Date` stays frozen past `useRealTimers()` until `setSystemTime()` with no instant gives the real one back.
/** `bun:test`'s hold on time: `setSystemTime` for the calendar, its `vi` for the scheduler. */
export function bunTime(loaded: unknown): TimePort {
    if (!isBunTimers(loaded)) {
        throw invariant('bun:test carries no setSystemTime, or its vi no fake timers');
    }
    const runner = loaded;
    let calendar = false;
    return {
        advance: async (ms) => {
            if (runner.vi.isFakeTimers()) {
                runner.vi.advanceTimersByTime(ms);
            } else {
                runner.setSystemTime(new Date(Date.now() + ms));
            }
        },
        isPinned: () => calendar || runner.vi.isFakeTimers(),
        pinCalendar: (now) => {
            calendar = true;
            runner.setSystemTime(now);
        },
        pinScheduler: (now) => {
            runner.vi.useFakeTimers();
            if (now !== undefined) {
                runner.setSystemTime(now);
            }
        },
        release: () => {
            calendar = false;
            if (runner.vi.isFakeTimers()) {
                runner.vi.useRealTimers();
            }
            runner.setSystemTime();
        },
    };
}
