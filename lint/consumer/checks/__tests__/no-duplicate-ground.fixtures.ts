import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { devNull } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';

import { packageWith } from '../../../__tests__/package-tree.fixtures.js';

export function initGit(root: string) {
    for (const key of Object.keys(process.env).filter((name) => name.startsWith('GIT_'))) {
        vi.stubEnv(key, undefined);
    }
    vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
    vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);
    execFileSync('git', ['init', '--quiet'], { cwd: root });
}

export const contentsOf = (root: string, ...files: string[]) =>
    files.map((file) => readFileSync(join(root, file), 'utf8'));

export const reader = (path: string): string => `api.fixture(directory('${path}'));\n`;

export function linkedReader() {
    const a = 'specs/a/__fixtures__/app';
    const b = 'specs/b/__fixtures__/app';
    const regular = 'specs/a/first.spec.ts';
    const source = reader('./__fixtures__/app/');
    const root = packageWith({
        [a]: 'same',
        [b]: 'same',
        [regular]: source,
        outside: source,
    });
    return { root, a, b, regular, source };
}
