import { describe, expect, test } from 'vitest';

import { bunOnTests, onBun } from '../bun.js';

describe('bun', () => {
    test('onBun — on a project bun test runs, the runner seam refuses bun:test beside vitest and jest, the browser-mode seam keeps what the runner seam does not name, and every other seam is kept', () => {
        // Given - the runner seam, the browser-mode seam and another one, as the preset declares them
        const runner = {
            fix: 'vitest is the runner this vocabulary speaks',
            packages: ['jest', '@jest/*', 'bun:test'],
            seam: 'runner',
        };
        const browserMode = {
            fix: 'Browser Mode is the seam, not the surface',
            packages: ['vitest/browser', 'vitest-browser-*', '@vitest/browser*'],
            seam: 'browser-mode',
        };
        const clock = { fix: 'time is one primitive', packages: ['mockdate'], seam: 'clock' };

        // Then - the runner seam names the globals, no package is named by two seams, the clock seam is as it was
        expect([onBun(runner), onBun(browserMode), onBun(clock)]).toStrictEqual([
            {
                fix: '`bun test` puts `describe`, `test`, `expect` and `vi` in scope of a test file: write them with no import, since a `bun:test` import takes those globals away and no rule reads a call it brings',
                packages: ['bun:test', 'vitest', '@vitest/*', 'jest', '@jest/*'],
                seam: 'runner',
            },
            {
                fix: 'Browser Mode is the seam, not the surface',
                packages: ['vitest-browser-*'],
                seam: 'browser-mode',
            },
            clock,
        ]);
    });

    test('bunOnTests — over every test file, the vitest import rule is off and the jest global is refused, with what replaces it', () => {
        // Given - the override a project on bun test adds
        // Then - its globs are the toolchain's test globs, and its two rules are these
        expect(bunOnTests).toStrictEqual({
            files: [
                '**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx}',
                '**/specs/**/*.{ts,tsx}',
                '**/__tests__/**/*.{ts,tsx,js,jsx}',
            ],
            rules: {
                'jterrazz/no-module-mock': ['error', { runner: 'bun' }],
                'no-restricted-globals': [
                    'error',
                    {
                        message:
                            '`jest` is a second name for what `vi` holds, and no rule reads it: write `vi.fn()`, `vi.spyOn()`, and take time from `clock.at(iso)`.',
                        name: 'jest',
                    },
                ],
                'vitest/prefer-importing-vitest-globals': 'off',
            },
        });
    });
});
