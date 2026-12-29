import { defineCapability } from '../../../chain/capability.js';
import type { ChainSignature } from '../../../chain/capability.js';
import type { ComponentUi } from './scenario.js';

type Wrapper = (ui: ComponentUi) => ComponentUi;

type WrapMethod<Self> = (wrapper: Wrapper) => Self;

type WrapChain<Self> = {
    /** invariant: Wrap every render in this chain. The project wrapper stays outermost. */
    wrap: WrapMethod<Self>;
};

export interface WrapSignature extends ChainSignature {
    readonly chain: WrapChain<this['self']>;
}

/** A later call replaces an earlier one: the wrappers do not nest. */
export const wrap = defineCapability<'wrap', null | Wrapper, [wrapper: Wrapper], WrapSignature>({
    initial: null,
    name: 'wrap',
    phase: 30,
    reduce: (_stated, [wrapper]) => wrapper,
    row: { group: 'Setup', name: '.wrap()', probe: '.wrap(' },
});
