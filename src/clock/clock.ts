import { testRunner } from '../chain/paths/runner-module.js';
import { pinnedClock } from './pinned-clock.js';
import type { Clock, PinnedClock } from './pinned-clock.js';
import { timeOf } from './runner-time.js';

export type { PinnedClock };

/** The one time primitive (`no-sampled-value-in-expectation`): `at()` pins the calendar, `run()` the scheduler too. */
export const clock: Clock = pinnedClock(timeOf(testRunner));
