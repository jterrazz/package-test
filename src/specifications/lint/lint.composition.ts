import type { MatrixRow } from '../../chain/capability.js';
import type { ActionsOf, SetupsOf } from '../../chain/chain.js';
import type { Started } from '../../chain/config.js';
import { defineSpecification } from '../../chain/define-specification.js';
import { getCallerDir } from '../../chain/paths/caller.js';
import { fixture } from '../../disk/fixture.capability.js';
import { fsFixtures } from '../../disk/fs-fixtures.adapter.js';
import type { LintSpecificationConfig, LintSpecificationOptions } from './lint.handle.js';
import { rules } from './rules.capability.js';
import { run } from './run.action.js';

const composition = {
    actions: [run],
    capabilities: [fixture, rules],
    options: {
        checkers: { group: 'Constructor option', name: 'checkers', probe: 'checkers:' },
        config: { group: 'Constructor option', name: 'config', probe: 'config:' },
        plugins: { group: 'Constructor option', name: 'plugins', probe: 'plugins:' },
        presets: { group: 'Constructor option', name: 'presets', probe: 'presets:' },
        root: { group: 'Constructor option', name: 'root', probe: 'root:' },
        settings: { group: 'Constructor option', name: 'settings', probe: 'settings:' },
    } satisfies Record<keyof LintSpecificationOptions, MatrixRow>,
} as const;

/** The chain `specification.lint()` hands out: a fixture tree, linted in a fresh working directory. */
export interface LintSpecification
    extends ActionsOf<typeof composition>, SetupsOf<typeof composition, LintSpecification> {}

export const lintDefinition = defineSpecification<
    LintSpecification,
    Started<LintSpecificationConfig, 'linters'>
>()({
    ...composition,
    adapters: (config: Started<LintSpecificationConfig, 'linters'>) => ({
        linters: config.linters,
        workdir: fsFixtures,
    }),
    locate: getCallerDir,
});
