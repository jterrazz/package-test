import { defineCapability } from '../chain/capability.js';
import type { ChainSignature } from '../chain/capability.js';
import type { ClockPort } from './clock.port.js';
import { instantOf } from './instant.js';

type ClockMethod<Self> = (iso: string) => Self;

type ClockChain<Self> = {
    /** invariant: Pin `Date` at `iso` for this chain. The clock belongs to the process for an app, job or module and to the page for a visit or render. */
    clock: ClockMethod<Self>;
};

export interface ClockSignature extends ChainSignature {
    readonly chain: ClockChain<this['self']>;
}

/** The instant is judged here, before any adapter sees it, and released when the action settles (`no-sampled-value-in-expectation`); a chain stating none hands the adapter `null`. */
export const clock = defineCapability<
    'clock',
    null | string,
    [iso: string],
    ClockSignature,
    { clock: ClockPort },
    'clock'
>({
    arm: (instant, adapters) => {
        // Stryker disable next-line ConditionalExpression: a null instant reads as the epoch, which is one, so judging it changes nothing
        if (instant !== null) {
            instantOf(instant, (value) => `.clock(${value})`);
        }
        return adapters.clock.pin(instant);
    },
    context: 'clock',
    initial: null,
    name: 'clock',
    phase: 50,
    reduce: (_pinned, [iso]) => iso,
    row: { group: 'Setup', name: '.clock()', probe: '.clock(' },
});
