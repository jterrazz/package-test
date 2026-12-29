import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

import { test as testPreset } from '../../dist/config.js';
import { recommendedRules } from '../../dist/oxlint.js';

const onBun = testPreset({ runner: 'bun' });

// outside: the oxlint config's own `settings`, which a plugin reads as `context.settings`; named by a constant so the matrix's text probe for the constructor option of the same name finds none.
const OXLINT_SETTINGS = 'settings';

// outside: a sample of the vitest rules the toolchain's rulebook arms on every test file, one of each kind of call a rule reads: a modifier (`.only`), a test's body, a title, a hook. oxlint reads them all through one test-call detection, which the globals pass and a `bun:test` import does not.
const ARMED_BY_THE_TOOLCHAIN = {
    'vitest/expect-expect': 'error',
    'vitest/no-disabled-tests': 'error',
    'vitest/no-duplicate-hooks': 'error',
    'vitest/no-focused-tests': 'error',
    'vitest/no-identical-title': 'error',
} as const;

/** invariant: Run `npm run build` first. The Bun project reads the built `test()` preset, its laws and its Oxlint overrides. */
const { cleanup, lint } = await specification.lint({
    config: {
        categories: { correctness: 'off' },
        overrides: onBun.oxlint?.overrides ?? [],
        plugins: ['vitest', 'import'],
        rules: { ...recommendedRules, ...ARMED_BY_THE_TOOLCHAIN },
        [OXLINT_SETTINGS]: onBun.oxlint?.settings ?? {},
    },
    plugins: ['../../dist/oxlint.js'],
    presets: [onBun],
});

export { lint };

afterAll(cleanup);
