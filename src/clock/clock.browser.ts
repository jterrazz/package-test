import { vi } from 'vitest';

import { pinnedClock } from './pinned-clock.js';
import type { Clock } from './pinned-clock.js';
import { vitestTime } from './vitest-time.adapter.js';

/** The page's clock: a page runs under Vitest alone. */
export const clock: Clock = pinnedClock(vitestTime({ vi }));
