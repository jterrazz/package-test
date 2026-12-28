import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inject, onTestFinished } from 'vitest';

import { ResponseAccessor } from '../../http/response.js';
import { deferRewritesTo } from '../../in-place/in-place.js';
import { WHOLE_MATCHER } from '../text-assertions.js';
import { expectedFile, registered } from './matchers.fixtures.js';

export const UUID = '5b3f6e6e-8f5f-4f7e-9c1d-2a6b7c8d9e0f';

export const WORKDIR = '/tmp/spec-run-abcdef';

export function plainCount(dir: string): ResponseAccessor {
    return new ResponseAccessor(
        { body: '42', headers: { 'content-type': 'text/plain' }, status: 200 },
        dir,
    );
}

export function goldenDir(content: string) {
    const dir = mkdtempSync(join(tmpdir(), 'untyped-golden-'));
    onTestFinished(() => {
        rmSync(dir, { force: true, recursive: true });
    });
    mkdirSync(join(dir, '__expected__'));
    const golden = expectedFile('count.http');
    const path = join(dir, golden.path);
    writeFileSync(path, content);
    return { dir, golden, read: () => readFileSync(path, 'utf8') };
}

export type Whole = (expected: unknown, options: unknown, stack: string) => unknown;

export function wholeOf(subject: unknown, negated = false): Whole {
    const compare = registered(subject, WHOLE_MATCHER, negated);
    return (expected, options, stack) => compare(expected, { options, stack });
}

export function scratchTest(call: string): { file: string; read: () => string; stack: string } {
    const scratch = mkdtempSync(join(tmpdir(), 'whole-in-place-'));
    const testFile = join(scratch, 'scratch.test.ts');
    writeFileSync(testFile, `test('records', async () => {\n    ${call}\n});\n`);
    // invariant: a scratch test is read back by the test that wrote it: written at once.
    deferRewritesTo(null);
    onTestFinished(() => {
        rmSync(scratch, { force: true, recursive: true });
        deferRewritesTo(() => inject('inPlaceRewrites'));
    });
    return {
        file: testFile,
        read: () => readFileSync(testFile, 'utf8'),
        stack: `Error: toMatch call site\n    at ${testFile}:2:5`,
    };
}
