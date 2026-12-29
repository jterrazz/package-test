import { defineCapability } from '../../chain/capability.js';
import type { ChainSignature } from '../../chain/capability.js';
import type { LintRules } from './lint.port.js';

type RulesChain<Self> = {
    /** invariant: Chain rules override the specification's `config`. The last call wins. */
    rules: (rules: LintRules) => Self;
};

export interface RulesSignature extends ChainSignature {
    readonly chain: RulesChain<this['self']>;
}

export const rules = defineCapability<'rules', LintRules, [rules: LintRules], RulesSignature>({
    initial: {},
    name: 'rules',
    phase: 0,
    reduce: (merged, [added]) => ({ ...merged, ...added }),
    row: { group: 'Setup', name: '.rules()', probe: '.rules(' },
});
