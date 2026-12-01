import type { VitestUtils } from 'vitest';

import { isRecord } from '../../lint/kit/project/json-shape.js';
import { invariant } from '../chain/refusals/refusal.js';
import type { TimePort } from './time.port.js';

const TIMERS = ['advanceTimersByTimeAsync', 'isFakeTimers', 'useFakeTimers', 'useRealTimers'];

function isVitestTimers(loaded: unknown): loaded is { vi: VitestUtils } {
    if (!isRecord(loaded)) {
        return false;
    }
    const { vi } = loaded;
    return isRecord(vi) && TIMERS.every((name) => typeof vi[name] === 'function');
}

/** Vitest's fake timers, read off the loaded `vitest`: `toFake: ['Date']` pins the calendar alone, and the default set takes the scheduler too. */
export function vitestTime(loaded: unknown): TimePort {
    if (!isVitestTimers(loaded)) {
        throw invariant('vitest carries no vi with fake timers');
    }
    const { vi } = loaded;
    return {
        advance: async (ms) => {
            await vi.advanceTimersByTimeAsync(ms);
        },
        isPinned: () => vi.isFakeTimers(),
        pinCalendar: (now) => {
            vi.useFakeTimers({ now, toFake: ['Date'] });
        },
        pinScheduler: (now) => {
            vi.useFakeTimers(now === undefined ? {} : { now });
        },
        release: () => {
            vi.useRealTimers();
        },
    };
}
