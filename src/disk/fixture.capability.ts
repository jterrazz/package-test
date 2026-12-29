import { defineCapability } from '../chain/capability.js';
import type { ChainSignature } from '../chain/capability.js';
import type { FixturePort } from './fixture.port.js';
import { requireDiskTarget } from './spec-path.js';
import type { DiskTarget } from './spec-path.js';

type FixtureMethod<Self> = (source: DiskTarget) => Self;

type FixtureChain<Self> = {
    /** invariant: The working directory receives the contents of a `directory()` and each `file()` under its own name. */
    fixture: FixtureMethod<Self>;
};

export interface FixtureSignature extends ChainSignature {
    readonly chain: FixtureChain<this['self']>;
}

/** Judged when stated, resolved on disk when armed; a later fixture overwrites an earlier one. */
export const fixture = defineCapability<
    'fixture',
    readonly DiskTarget[],
    [source: DiskTarget],
    FixtureSignature,
    { workdir: FixturePort }
>({
    arm: (targets, { workdir }, { testDir, workDir }) => {
        if (workDir !== null) {
            for (const target of targets) {
                workdir.layer(target.path, testDir, workDir);
            }
        }
        return {};
    },
    initial: [],
    name: 'fixture',
    phase: 20,
    reduce: (targets, [source]) => [...targets, requireDiskTarget('fixture', source)],
    row: { group: 'Setup', name: '.fixture()', probe: '.fixture(' },
});
