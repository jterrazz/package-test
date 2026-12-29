import { defineCapability } from '../../../chain/capability.js';
import type { ChainSignature } from '../../../chain/capability.js';
import type { ViewportPort } from './viewport.port.js';

type Size = { height: number; width: number };

type ViewportMethod<Self> = (size: Size) => Self;

type ViewportChain<Self> = {
    /** invariant: The viewport applies to this render. The project size is restored after the test. */
    viewport: ViewportMethod<Self>;
};

export interface ViewportSignature extends ChainSignature {
    readonly chain: ViewportChain<this['self']>;
}

/** A chain stating none leaves the page at the project's size, unresized. */
export const viewport = defineCapability<
    'viewport',
    null | Size,
    [size: Size],
    ViewportSignature,
    { viewport: ViewportPort }
>({
    arm: async (size, adapters) => (size === null ? undefined : await adapters.viewport.size(size)),
    initial: null,
    name: 'viewport',
    phase: 30,
    reduce: (_stated, [size]) => size,
    row: { group: 'Setup', name: '.viewport()', probe: '.viewport(' },
});
