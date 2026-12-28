import type { ActionOption, ChainSignature, MatrixRow, Operation, Run } from './capability.js';
import type { ChainConfig } from './config.js';

export type SliceReader = <Slice>(capability: {
    readonly initial: Slice;
    readonly name: string;
}) => Slice;

export type Action<
    Name extends string,
    Args extends readonly unknown[],
    Result,
    Signature extends ChainSignature = ChainSignature,
    Needs extends object = Record<never, never>,
    Config extends ChainConfig = ChainConfig,
> = {
    readonly accessors: readonly MatrixRow[];
    readonly targets?: readonly MatrixRow[];
    readonly kind: 'action';
    readonly name: Name;
    readonly options?: readonly ActionOption<string>[];
    readonly row: MatrixRow;
    /** A type alone, never set at runtime: `ChainOf` reads it. */
    readonly signature?: Signature;
    readonly verbs?: readonly MatrixRow[];
    readonly prepare?: Operation<
        (
            args: Args,
            read: SliceReader,
        ) => Promise<{ readonly workDir: null | string }> | { readonly workDir: null | string }
    >;
    readonly perform: Operation<
        (args: Args, read: SliceReader, adapters: Needs, run: Run<Config>) => Promise<Result>
    >;
};

export type AnyAction = Readonly<
    Action<string, readonly unknown[], unknown, ChainSignature, object>
>;

export function defineAction<
    const Name extends string,
    const Args extends readonly unknown[],
    Result,
    Signature extends ChainSignature = ChainSignature,
    Needs extends object = Record<never, never>,
    Config extends ChainConfig = ChainConfig,
>(
    definition: Omit<Action<Name, Args, Result, Signature, Needs, Config>, 'kind'>,
): Action<Name, Args, Result, Signature, Needs, Config> {
    return { ...definition, kind: 'action' };
}
