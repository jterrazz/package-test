import type { OxlintConfig } from '@jterrazz/typescript/oxlint';

type Override = NonNullable<OxlintConfig['overrides']>[number];

// invariant: the globs are those the toolchain's rulebook arms its vitest rules over, so the override reaches every file the rule does; on a `bun:test` import the rule reads no import, and its fix writes vitest's beside it.

const TEST_FILES = [
    '**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx}',
    '**/specs/**/*.{ts,tsx}',
    '**/__tests__/**/*.{ts,tsx,js,jsx}',
];

const BUN_RUNNER = {
    fix: 'bun:test is the runner this project declares: `test`, `expect` and `mock` come from it',
    packages: ['vitest', '@vitest/*', 'jest', '@jest/*'],
    seam: 'runner',
};

export const onBun = <Seam extends { seam: string }>(seam: Seam): Seam =>
    seam.seam === BUN_RUNNER.seam ? { ...seam, ...BUN_RUNNER } : seam;

export const bunOnTests: Override = {
    files: TEST_FILES,
    rules: { 'vitest/prefer-importing-vitest-globals': 'off' },
};
