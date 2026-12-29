import { defineCapability } from '../../../chain/capability.js';
import type { ChainSignature } from '../../../chain/capability.js';

/** invariant: The page sees these entries when its first script runs. */
type StorageSeed = {
    /** outside: Entries for `localStorage`. */
    local?: Readonly<Record<string, string>>;
    /** outside: Entries for `sessionStorage`. */
    session?: Readonly<Record<string, string>>;
};

/** A seed, or `'throws'`: the browser refuses every read of web storage with a `SecurityError`, as a browser blocking site data does. */
export type StorageState = 'throws' | StorageSeed;

type StorageMethod<Self> = (state: StorageState) => Self;

type StorageChain<Self> = {
    /** invariant: Seed both stores or block access with `"throws"` before the page's first script. The last call replaces the previous state. */
    storage: StorageMethod<Self>;
};

export interface StorageSignature extends ChainSignature {
    readonly chain: StorageChain<this['self']>;
}

export const storage = defineCapability<
    'storage',
    null | StorageState,
    [state: StorageState],
    StorageSignature
>({
    initial: null,
    name: 'storage',
    phase: 10,
    reduce: (_held, [state]) => state,
    row: { group: 'Setup', name: '.storage()', probe: '.storage(' },
});
