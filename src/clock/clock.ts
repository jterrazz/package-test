import { memberOf } from '../chain/paths/loaded-module.js';
import { bunTestModule, esModule, testRunner } from '../chain/paths/runner-module.js';
import { bunTime } from './bun-time.adapter.js';
import { pinnedClock } from './pinned-clock.js';
import type { Clock, PinnedClock } from './pinned-clock.js';
import type { TimePort } from './time.port.js';
import { vitestTime } from './vitest-time.adapter.js';

export type { PinnedClock };

// invariant: each runner's module is loaded under that runner alone: a Vitest process never imports `bun:test`, and `bun test` never reaches `vitest`.
function timeOfThisRunner(): TimePort {
    if (testRunner === 'bun') {
        return bunTime(bunTestModule());
    }
    const vitest = esModule('vitest');
    return vitestTime(memberOf(vitest, 'vi'));
}

/** The one time primitive (`no-sampled-value-in-expectation`): `at()` pins the calendar, `run()` the scheduler too. */
export const clock: Clock = pinnedClock(timeOfThisRunner());
