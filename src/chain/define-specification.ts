import type { Action, AnyAction } from './action.js';
import type {
    AnyCapability,
    Capability,
    ContextKey,
    Intersect,
    MatrixRow,
    SetupContext,
    Sharing,
} from './capability.js';
import type { ChainConfig } from './config.js';
import { perform } from './perform.js';
import { invariant } from './refusals/refusal.js';
import { applied, EMPTY_STATE } from './state.js';
import type { ChainState } from './state.js';

export type Composition = {
    readonly actions: readonly AnyAction[];
    readonly capabilities: readonly (AnyCapability | Sharing)[];
    readonly options: Readonly<Record<string, MatrixRow>>;
};

type NeedsOf<Member> =
    Member extends Capability<
        string,
        infer _Slice,
        infer _Args,
        infer _Signature,
        infer Needs,
        infer _Context
    >
        ? Needs
        : Member extends Action<string, infer _Args, infer _Result, infer _Signature, infer Needs>
          ? Needs
          : unknown;

type AdaptersOf<C extends Composition> = Intersect<
    NeedsOf<C['actions'][number] | C['capabilities'][number]>
>;

type MemberNames<C extends Composition> =
    | C['actions'][number]['name']
    | C['capabilities'][number]['name'];

type SameMembers<Self, C extends Composition> = [keyof Self] extends [MemberNames<C>]
    ? [MemberNames<C>] extends [keyof Self]
        ? unknown
        : { readonly composedButNotOnTheChain: Exclude<MemberNames<C>, keyof Self> }
    : { readonly onTheChainButNotComposed: Exclude<keyof Self, MemberNames<C>> };

type Wiring<C extends Composition, Config extends ChainConfig> = {
    // invariant: typed as written: a parameter left to context makes the specification context-sensitive, and the composition is then not inferred.
    readonly adapters: (config: Config) => AdaptersOf<C> & object;
    readonly locate: () => string;
};

type SpecificationDefinition<Self, Config extends ChainConfig> = {
    readonly composition: Composition;
    readonly open: (config: Config) => Self;
};

type SpecificationDefiner<Self, Config extends ChainConfig> = <const C extends Composition>(
    definition: C & SameMembers<Self, C> & Wiring<C, Config>,
) => SpecificationDefinition<Self, Config>;

type Wired = Composition & Pick<Wiring<Composition, ChainConfig>, 'locate'>;

// invariant: each setup a shared setting names, applied as if called with it; a setting no setup names is ignored.
function withSharedSettings(
    setups: readonly AnyCapability[],
    state: ChainState,
    context: Partial<Record<ContextKey, unknown>>,
    setup: SetupContext<object>,
): ChainState {
    let next = state;
    for (const capability of setups) {
        // Stryker disable next-line ConditionalExpression: no shared setting is keyed by the text of an absent context
        const value = capability.context === undefined ? undefined : context[capability.context];
        if (value !== undefined) {
            next = applied(next, capability, [value], setup);
        }
    }
    return next;
}

// invariant: `with()` leaves the directory unfixed, so a context written in a helper file never anchors the paths of the test using it.
function chainOf(
    definition: Wired,
    setup: SetupContext<object>,
    state: ChainState,
): Record<string, unknown> {
    const here = (): string => state.testDir ?? definition.locate();
    const setups = definition.capabilities.filter(
        (capability): capability is AnyCapability => capability.kind === 'setup',
    );
    const chain: Record<string, unknown> = {};
    for (const capability of definition.capabilities) {
        chain[capability.name] =
            capability.kind === 'context'
                ? (context: Partial<Record<ContextKey, unknown>>) =>
                      chainOf(definition, setup, withSharedSettings(setups, state, context, setup))
                : (...args: unknown[]) =>
                      chainOf(definition, setup, {
                          ...applied(state, capability, args, setup),
                          testDir: here(),
                      });
    }
    for (const action of definition.actions) {
        chain[action.name] = async (...args: unknown[]) =>
            await perform(setups, action, args, {
                config: setup.config,
                adapters: setup.adapters,
                state,
                testDir: here(),
            });
    }
    return chain;
}

// invariant: SameMembers ties these names to Self. Each must be an own method, including names a prototype already has.
export function hasMembers(
    chain: Record<string, unknown>,
    definition: Pick<Composition, 'actions' | 'capabilities'>,
): boolean {
    return [...definition.capabilities, ...definition.actions].every(
        ({ name }) => Object.hasOwn(chain, name) && typeof chain[name] === 'function',
    );
}

export function defineSpecification<
    Self,
    Config extends ChainConfig = ChainConfig,
>(): SpecificationDefiner<Self, Config> {
    return (definition) => {
        function complete(chain: Record<string, unknown>): chain is Record<string, unknown> & Self {
            return hasMembers(chain, definition);
        }
        return {
            composition: definition,
            open: (config) => {
                const chain = chainOf(
                    definition,
                    { config, adapters: definition.adapters(config) },
                    EMPTY_STATE,
                );
                if (!complete(chain)) {
                    throw invariant('the composed chain is missing a method');
                }
                return chain;
            },
        };
    };
}
