import { bunTestModule, esModule, testRunner } from '../chain/paths/runner-module.js';
import { bunTime } from './bun-time.adapter.js';
import { pinnedClock } from './pinned-clock.js';
import type { Clock } from './pinned-clock.js';
import { vitestTime } from './vitest-time.adapter.js';

export type { PinnedClock } from './pinned-clock.js';

// invariant: each runner's module is loaded under that runner alone: a Vitest process never imports `bun:test`, and `bun test` never reaches `vitest`.
/** The one time primitive (`no-sampled-value-in-expectation`): `at()` pins the calendar, `run()` the scheduler too. */
export const clock: Clock = pinnedClock(
    testRunner === 'bun' ? bunTime(bunTestModule()) : vitestTime(esModule('vitest')),
);
