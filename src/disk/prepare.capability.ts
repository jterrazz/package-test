import { defineCapability } from '../chain/capability.js';
import type { ChainSignature } from '../chain/capability.js';
import { refusal } from '../chain/refusals/refusal.js';
import type { PreparePort, PrepareStep } from './prepare.port.js';

type PrepareChain<Self> = {
    /** invariant: Preparations run in order after all fixtures and links. They can create a `.git` directory, empty folders and ignored files. */
    prepare: (step: PrepareStep) => Self;
};

export interface PrepareSignature extends ChainSignature {
    readonly chain: PrepareChain<this['self']>;
}

function isStep(step: unknown): step is PrepareStep {
    return typeof step === 'function';
}

function requireStep(step: unknown): PrepareStep {
    if (isStep(step)) {
        return step;
    }
    throw new TypeError(
        refusal({
            fix: "hand it a function of the working directory: .prepare((workdir) => { execFileSync('git', ['init'], { cwd: workdir }); })",
            found: `prepare(${JSON.stringify(step) ?? typeof step}), no step to run`,
            read: 'docs/guides/cli-specs.md#prepare-what-no-fixture-can-carry',
            why: 'A step is run over the working directory once the fixtures are laid; only a function can be run.',
        }),
    );
}

/** Armed after `.fixture()` and `.link()`: a step shapes the tree they laid, never the reverse. */
export const prepare = defineCapability<
    'prepare',
    readonly PrepareStep[],
    [step: PrepareStep],
    PrepareSignature,
    { steps: PreparePort }
>({
    arm: async (prepared, { steps }, { workDir }) => {
        if (workDir !== null) {
            await steps.run(prepared, workDir);
        }
        return {};
    },
    initial: [],
    name: 'prepare',
    phase: 26,
    reduce: (steps, [step]) => [...steps, requireStep(step)],
    row: { group: 'Setup', name: '.prepare()', probe: '.prepare(' },
});
