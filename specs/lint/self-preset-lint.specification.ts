import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

import { self } from '../../.artifacts/dev/preset.js';
import { test as testPreset } from '../../dist/config.js';

/** invariant: Run `npm run build` first. The suite applies both `test()` and the self preset to this package. */
const { cleanup, lint } = await specification.lint({ presets: [testPreset(), self()] });

export { lint };

afterAll(cleanup);
