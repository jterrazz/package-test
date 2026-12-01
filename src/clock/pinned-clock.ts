import { refusal } from '../chain/refusals/refusal.js';
import { instantOf } from './instant.js';
import type { TimePort } from './time.port.js';

/** A pinned clock, released when the `using` scope that declared it ends. */
export type PinnedClock = Disposable;

/** The one time primitive (`no-sampled-value-in-expectation`): `at()` pins the calendar, `run()` the scheduler too. */
export type Clock = {
    /** Move the pinned clock forward; under `clock.run` fire what came due. Refused with no clock taken. */
    readonly advance: (ms: number) => Promise<void>;
    /** Pin `Date` at `iso` for the current scope; the scheduler stays real. */
    readonly at: (iso: string) => PinnedClock;
    /** Take the scheduler as well as the calendar; `clock.advance` makes timers due. */
    readonly run: (iso?: string) => PinnedClock;
};

/** The clock over one runner's hold on time: the same refusals, the same scope, whichever runner holds it. */
export function pinnedClock(time: TimePort): Clock {
    // outside: one clock per test: vitest's fake timers restore only the real clock, so a nested scope ending would end the outer one too.
    function take(method: string, pin: () => void): PinnedClock {
        if (time.isPinned()) {
            throw new Error(
                refusal({
                    fix: 'end the first scope before taking another, or state the instant on the chain (`.clock(iso)`) rather than around it',
                    found: `clock.${method}(), and a clock is already pinned`,
                    read: 'docs/reference/time-and-doubles.md#the-clock',
                    why: 'One clock per test: ending a nested scope would end the outer one too.',
                }),
            );
        }
        pin();
        return {
            [Symbol.dispose]: () => {
                time.release();
            },
        };
    }

    return {
        async advance(ms) {
            if (!time.isPinned()) {
                throw new Error(
                    refusal({
                        fix: "take one first: `using _ = clock.at('<iso>')` (the calendar) or `using _ = clock.run()` (the scheduler)",
                        found: 'clock.advance(), and no clock is pinned',
                        read: 'docs/reference/time-and-doubles.md#the-clock',
                        why: "Only a pinned clock moves: the real one holds no time of the test's to advance.",
                    }),
                );
            }
            await time.advance(ms);
        },

        at(iso) {
            const now = instantOf(iso, (value) => `clock.at(${value})`);
            return take('at', () => {
                time.pinCalendar(now);
            });
        },

        run(iso) {
            const now =
                iso === undefined ? undefined : instantOf(iso, (value) => `clock.run(${value})`);
            return take('run', () => {
                time.pinScheduler(now);
            });
        },
    };
}
