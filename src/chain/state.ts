import type { SliceReader } from './action.js';
import type { AnyCapability, SetupContext } from './capability.js';

export type ChainState = {
    readonly slices: Readonly<Record<string, unknown>>;
    /** Fixed by the chain's first call other than `with()`; `null` until then. */
    readonly testDir: null | string;
};

export const EMPTY_STATE: ChainState = { slices: {}, testDir: null };

export function readerOf(state: ChainState): SliceReader {
    // invariant: only the named reducer can populate this key, including with an explicit undefined.
    function read<Slice>(capability: { readonly initial: Slice; readonly name: string }): Slice;
    function read({
        initial,
        name,
    }: {
        readonly initial: unknown;
        readonly name: string;
    }): unknown {
        return Object.hasOwn(state.slices, name) ? state.slices[name] : initial;
    }
    return read;
}

export function applied(
    state: ChainState,
    capability: AnyCapability,
    args: readonly unknown[],
    setup: SetupContext<object>,
): ChainState {
    const slice = capability.reduce(readerOf(state)(capability), args, setup);
    return { ...state, slices: { ...state.slices, [capability.name]: slice } };
}
