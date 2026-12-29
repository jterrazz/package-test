import { defineCapability } from '../../../chain/capability.js';
import type { ChainSignature } from '../../../chain/capability.js';

type ConnectChain<Self> = {
    /** invariant: Like curl's `--connect-to`, this changes only the socket address. The Host header and TLS name follow the URL. The last call wins. */
    connect: (address: string) => Self;
};

export interface ConnectSignature extends ChainSignature {
    readonly chain: ConnectChain<this['self']>;
}

/** Read by the exchange, never armed: the address is where one request is sent, not a state of the world. */
export const connect = defineCapability<
    'connect',
    null | string,
    [address: string],
    ConnectSignature
>({
    initial: null,
    name: 'connect',
    phase: 0,
    reduce: (_held, [address]) => address,
    row: { group: 'Setup', name: '.connect()', probe: '.connect(' },
});
