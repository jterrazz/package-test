import type { ChainConfig } from './config.js';
import type { ChainContext } from './context/with.capability.js';

type MatrixGroup =
    | 'Constructor option'
    | 'Result accessor'
    | 'Route option'
    | 'Setup'
    | 'Target'
    | 'Terminal action'
    | 'Verb';

/** `probe` is a call in `lint/self/corpus/matrix-calls.ts`'s grammar, or a literal. */
export type MatrixRow = {
    readonly group: MatrixGroup;
    readonly member?: string;
    readonly name: string;
    readonly probe: string;
};

export type ContextKey = keyof ChainContext;

export type Intersect<Union> = (Union extends unknown ? (member: Union) => void : never) extends (
    all: infer All,
) => void
    ? All
    : never;

export type SpecificationParams = {
    readonly databaseKey: string;
    readonly services: Record<string, unknown>;
};

/** Each definition extends this, naming its methods over `this['self']` and `this['params']`; `ChainOf` fills both in. */
export interface ChainSignature {
    readonly chain: object;
    readonly params: SpecificationParams;
    readonly self: unknown;
}

export type Armed = {
    /** Released in reverse arm order; an adapter may defer it to the test's end. */
    readonly release?: () => void;
    /** Preferred over the action's own error. */
    readonly violation?: () => Error | null;
};

export type Run<Config extends ChainConfig = ChainConfig> = {
    readonly config: Config;
    readonly testDir: string;
    readonly workDir: null | string;
};

export type SetupContext<Needs, Config extends ChainConfig = ChainConfig> = {
    readonly config: Config;
    readonly adapters: Needs;
};

// invariant: a concrete setup can be selected from a heterogeneous chain. Its operation has method variance.
declare abstract class Dispatch<Handler extends (...args: never[]) => unknown> {
    abstract run(...args: Parameters<Handler>): ReturnType<Handler>;
}

export type Operation<Handler extends (...args: never[]) => unknown> = Dispatch<Handler>['run'];

export type Capability<
    Name extends string,
    Slice,
    Args extends readonly unknown[],
    Signature extends ChainSignature = ChainSignature,
    Needs extends object = Record<never, never>,
    Context extends ContextKey = never,
    Config extends ChainConfig = ChainConfig,
> = {
    readonly context?: Context;
    readonly initial: Slice;
    readonly kind: 'setup';
    readonly name: Name;
    /** Arm order across the setups of a chain: a lower phase arms first, and each setup states its own. */
    readonly phase: number;
    readonly row: MatrixRow;
    /** A type alone, never set at runtime: `ChainOf` reads it. */
    readonly signature?: Signature;
    /** Absent when the action reads the slice instead. */
    readonly arm?: Operation<
        (
            slice: Slice,
            adapters: Needs,
            run: Run<Config>,
        ) => Armed | Promise<Armed | undefined> | undefined
    >;
    readonly reduce: Operation<
        (slice: Slice, args: Args, setup: SetupContext<Needs, Config>) => Slice
    >;
};

export type AnyCapability = Capability<
    string,
    unknown,
    readonly unknown[],
    ChainSignature,
    object,
    ContextKey
>;

export type ActionOption<Name extends string> = {
    readonly kind: 'option';
    readonly name: Name;
    readonly row: MatrixRow;
};

export type Sharing = { readonly kind: 'context'; readonly name: 'with'; readonly row: MatrixRow };

export function defineCapability<
    const Name extends string,
    Slice,
    const Args extends readonly unknown[],
    Signature extends ChainSignature = ChainSignature,
    Needs extends object = Record<never, never>,
    const Context extends ContextKey = never,
    Config extends ChainConfig = ChainConfig,
>(
    definition: Omit<Capability<Name, Slice, Args, Signature, Needs, Context, Config>, 'kind'>,
): Capability<Name, Slice, Args, Signature, Needs, Context, Config> {
    return { ...definition, kind: 'setup' };
}
