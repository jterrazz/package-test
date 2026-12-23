import { memberOf } from '../chain/paths/loaded-module.js';
import { bunTestModule, esModule } from '../chain/paths/runner-module.js';
import type { Runner } from '../chain/paths/runner-module.js';
import { bunTime } from './bun-time.adapter.js';
import type { TimePort } from './time.port.js';
import { vitestTime } from './vitest-time.adapter.js';

/** The hold on time of the runner named, read off that runner's own module, and never the other's. */
export function timeOf(runner: Runner): TimePort {
    return runner === 'bun'
        ? bunTime(bunTestModule())
        : vitestTime(memberOf(esModule('vitest'), 'vi'));
}
