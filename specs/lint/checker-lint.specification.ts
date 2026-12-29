import { specification } from '@jterrazz/test';
import { resolve } from 'node:path';
import { afterAll } from 'vitest';

const REPOSITORY = resolve(import.meta.dirname, '../..');

/** invariant: Run `npm run build` first. The checker loads the conventions as shipped. */
const { cleanup, lint } = await specification.lint({
    checkers: [
        `node ${REPOSITORY}/node_modules/@jterrazz/typescript/dist/checker.js --preset ${REPOSITORY}/dist/checker.js`,
    ],
});

export { lint };

afterAll(cleanup);
