import type { OxlintConfig } from '@jterrazz/typescript/oxlint';

import { packagesLoadedFor } from '../../kit/project/loaded-packages.js';

type Override = NonNullable<OxlintConfig['overrides']>[number];

// invariant: the globs are those the toolchain's rulebook arms its vitest rules over, so the override reaches every file those rules do.
const TEST_FILES = [
    '**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx}',
    '**/specs/**/*.{ts,tsx}',
    '**/__tests__/**/*.{ts,tsx,js,jsx}',
];

// outside: oxlint reads a call as a test's when its name is a runner's global or comes from `vitest`, never when it comes from `bun:test`, and `bun test` gives a file its globals only while the file imports nothing from `bun:test`. So a test file under `bun test` writes the globals, and every rule reads it.
const BUN_RUNNER = {
    fix: '`bun test` puts `describe`, `test`, `expect` and `vi` in scope of a test file: write them with no import, since a `bun:test` import takes those globals away and no rule reads a call it brings',
    packages: ['bun:test', 'vitest', '@vitest/*', 'jest', '@jest/*'],
    seam: 'runner',
};

// invariant: `vitest/browser` and `@vitest/browser*` are the runner seam's on bun, so the browser-mode seam keeps the one family the runner seam does not name, and an import draws one finding.
const BUN_BROWSER_MODE = { packages: ['vitest-browser-*'], seam: 'browser-mode' };

const ON_BUN: readonly { seam: string }[] = [BUN_RUNNER, BUN_BROWSER_MODE];

export const onBun = <Seam extends { seam: string }>(seam: Seam): Seam => ({
    ...seam,
    ...ON_BUN.find((own) => own.seam === seam.seam),
});

// invariant: `vi` is the one namespace of doubles and time the rules read (`vitest/no-restricted-vi-methods`, `no-module-mock`); `jest`, the second global `bun test` gives for the same calls, is refused whole.
const JEST_GLOBAL = {
    message:
        '`jest` is a second name for what `vi` holds, and no rule reads it: write `vi.fn()`, `vi.spyOn()`, and take time from `clock.at(iso)`.',
    name: 'jest',
};

// outside: the compiler reads the runner's globals from `bun-types/test-globals`, which the tsconfig names and no module imports; an installer that hoists nothing resolves it only where the unit declares `bun-types`.
export const loadedOnBun = (root: string): string[] => [...packagesLoadedFor(root), 'bun-types'];

// invariant: the runner travels as a setting, never as a rule option, since an override's entry for a rule replaces the project's own options for it (a `modules` allow-list among them) while settings merge.
export const BUN_SETTINGS: Readonly<Record<string, unknown>> = Object.freeze({
    jterrazz: Object.freeze({ runner: 'bun' }),
});

export const bunOnTests: Override = {
    files: TEST_FILES,
    rules: {
        'no-restricted-globals': ['error', JEST_GLOBAL],
        'vitest/prefer-importing-vitest-globals': 'off',
    },
};
