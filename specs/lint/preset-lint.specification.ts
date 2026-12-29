import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

import { test as testPreset } from '../../dist/config.js';

/** invariant: Run `npm run build` first. The toolchain gets these laws from the built `test()` preset. */
const { cleanup, lint } = await specification.lint({ presets: [testPreset()] });

export { lint };

afterAll(cleanup);
