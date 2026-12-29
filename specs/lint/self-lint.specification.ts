import { specification } from '@jterrazz/test';
import { resolve } from 'node:path';
import { afterAll } from 'vitest';

const REPOSITORY = resolve(import.meta.dirname, '../..');

/** invariant: Run `npm run build` first. These checks cover only this package. */
const { cleanup, lint } = await specification.lint({
    checkers: [`node ${REPOSITORY}/.artifacts/dev/self.js check`],
});

export { lint };

afterAll(cleanup);
