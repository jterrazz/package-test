#!/usr/bin/env node
import { resolve } from 'node:path';

import { refusal } from '../../../chain/refusals/refusal.js';
import { shouldUpdateSnapshots } from '../../../expectations/in-place/update.js';
import { judgeSplit } from './route-split.js';

// outside: runs after `vitest --merge-reports`, which runs no global setup; a failed merge stops before it.
const { failure, line } = await judgeSplit(resolve('.'), {
    failed: 0,
    update: shouldUpdateSnapshots(),
});
if (failure !== undefined) {
    process.stderr.write(`${refusal(failure)}\n`);
    process.exit(1);
}
if (line !== undefined) {
    process.stdout.write(`${line}\n`);
}
