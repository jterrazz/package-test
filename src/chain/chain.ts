import type { Capability, ChainSignature, Intersect, SpecificationParams } from './capability.js';
import type { ChainContext } from './context/with.capability.js';
import type { Composition } from './define-specification.js';

type Names<List extends readonly { readonly name: string }[]> = List[number]['name'];

// invariant: read off the type parameter: the optional `context` read by shape infers every key under a consumer's options (no `exactOptionalPropertyTypes`).
type ContextOf<C extends Composition> = C['capabilities'][number] extends infer Member
    ? Member extends Capability<
          string,
          infer _Slice,
          infer _Args,
          infer _Signature,
          infer _Needs,
          infer Key
      >
        ? Key
        : never
    : never;

type SharingOf<C extends Composition, Self> =
    'with' extends Names<C['capabilities']>
        ? {
              with: (context: Pick<ChainContext, ContextOf<C>>) => Self;
          }
        : unknown;

type MethodsOf<Member, P extends SpecificationParams, Self> = Member extends {
    readonly signature?: infer Signature;
}
    ? Signature extends ChainSignature
        ? (Signature & { readonly params: P; readonly self: Self })['chain']
        : never
    : never;

type Selected<
    List extends readonly { readonly name: string }[],
    P extends SpecificationParams,
    Self,
> = Intersect<MethodsOf<List[number], P, Self>>;

type ChainOf<
    List extends readonly { readonly name: string }[],
    P extends SpecificationParams,
    Self,
> = Pick<Selected<List, P, Self>, Extract<Names<List>, keyof Selected<List, P, Self>>>;

/** Terminal actions see the typed services of this specification. */
export type ActionsOf<
    C extends Composition,
    Services extends Record<string, unknown> = Record<string, unknown>,
> = ChainOf<C['actions'], { databaseKey: string; services: Services }, never>;

/** Each setup returns the same chain, with the exact database names the specification accepts. */
export type SetupsOf<C extends Composition, Self, DatabaseKey extends string = string> = ChainOf<
    C['capabilities'],
    { databaseKey: DatabaseKey; services: Record<string, unknown> },
    Self
> &
    SharingOf<C, Self>;
