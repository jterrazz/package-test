import type { VitestUtils } from 'vitest';

import { carriesFunctions } from '../chain/paths/loaded-module.js';
import { invariant } from '../chain/refusals/refusal.js';
import type { TimePort } from './time.port.js';

/** Vitest's fake timers, read off its `vi`: `toFake: ['Date']` pins the calendar alone, and the default set takes the scheduler too. */
export function vitestTime(vi: unknown): TimePort {
    if (
        !carriesFunctions<VitestUtils>(vi, [
            'advanceTimersByTimeAsync',
            'isFakeTimers',
            'useFakeTimers',
            'useRealTimers',
        ])
    ) {
        throw invariant('vitest carries no vi with fake timers');
    }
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
