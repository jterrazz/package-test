import { defineCapability } from '../capability.js';
import type { ChainSignature } from '../capability.js';

type HeadersMethod<Self> = (headers: Record<string, string>) => Self;

type HeadersChain<Self> = {
    /** invariant: Multiple calls merge the HTTP headers for this exchange. */
    headers: HeadersMethod<Self>;
};

export interface HeadersSignature extends ChainSignature {
    readonly chain: HeadersChain<this['self']>;
}

export const headers = defineCapability<
    'headers',
    Readonly<Record<string, string>>,
    [headers: Record<string, string>],
    HeadersSignature,
    Record<never, never>,
    'headers'
>({
    context: 'headers',
    initial: {},
    name: 'headers',
    phase: 0,
    reduce: (held, [added]) => ({ ...held, ...added }),
    row: { group: 'Setup', name: '.headers()', probe: '.headers(' },
});
