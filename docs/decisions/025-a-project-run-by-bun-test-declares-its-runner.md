# ADR-025: A project run by `bun test` declares its runner

**Status:** Proposed
**Date:** 2026-12-01

## Context

The port of spwn to TypeScript on Bun runs its tests under `bun test`, whose API is the module `bun:test`: the engine uses `bun:sqlite` and `Bun.listen`, which Vitest on Node cannot load. On 2026-12-01 the maintainer chose to make the packages evolve for it.

The trial (spwn's `spike/bun`) met three Vitest assumptions on such a project:

- `vitest/prefer-importing-vitest-globals`, armed on every test file by the toolchain's rulebook, reads a `bun:test` import as no import, and its fix wrote `import { expect, test } from 'vitest'` beside it in four files: nine redeclarations, and `vitest` unlisted for knip.
- The `test()` preset derives a `vitest.config.ts` no runner of the project reads.
- The `no-second-test-runtime-runner` law names Vitest as the one runner, and `one-describe-per-file`'s fix took `describe` from `vitest`.

Two facts decide the form, both measured on 2026-12-01 (oxlint 1.89.0, Bun 1.4.5):

- oxlint's Vitest and Jest rules read a call as a test's when its name is a runner's global or is imported from `vitest`, and never when it is imported from `bun:test`. One file with two nested `describe`s, a focused test, a `toMatchSnapshot` and a test with no assertion drew nothing from `max-nested-describe`, `prefer-lowercase-title`, `no-restricted-matchers`, `no-focused-tests` or `expect-expect` while it imported `bun:test`, and drew every one of them, as under a `vitest` import, once the import was gone.
- `bun test` puts `describe`, `test`, `it`, `expect`, the hooks, `vi` and `jest` in scope of a test file, and only while the file imports nothing from `bun:test`: beside such an import, `test` is not defined.

A first form of this decision let the test files import `bun:test` and switched one rule off. An independent read refused it: every Vitest rule stayed configured and none fired.

## Decision

A project run by `bun test` says so on the preset, `test({ runner: 'bun' })`, a closed choice of `'vitest'` (the default) or `'bun'`. The runner is never guessed from the dependencies, since a project on the `bun` platform may still run Vitest.

On `'bun'`, a test file is written with the runner's globals and imports no runner: `no-second-test-runtime-runner` refuses `bun:test` beside `vitest`, `@vitest/*`, `jest` and `@jest/*`. So every rule of the Vitest mode reads a Bun test file as it reads a Vitest one, and none is rewritten. Beside it, the preset:

- derives no `vitest.config.ts`;
- switches `vitest/prefer-importing-vitest-globals` off over the globs the rulebook arms it on, the one rule that asks for the import this mode refuses;
- refuses the global `jest` in a test file (`no-restricted-globals`), since `vi` is the one name `vitest/no-restricted-vi-methods` and `no-module-mock` read;
- leaves `vitest/browser` and `@vitest/browser*` to the runner seam, so one import draws one finding.

Whatever the declaration: `bun:test` is a second runner of a project on Vitest; it is test material to `no-test-code-in-production`; `no-expect-outside-a-test` reads the runner's `expect` from `vitest`, from `bun:test` and as a global; `no-module-mock` reads `jest.mock` and `mock.module` beside `vi.mock`; and `one-describe-per-file`'s fix joins the runner import the file already holds, and writes none in a file that holds none.

## Consequences

- No rule of the Vitest mode is switched off under `bun test` but the one that asks for the import. What is proved and what is argued:
    - proved, `specs/lint/no-second-test-runtime/on-bun.spec.ts`: the import law, the refusal of `jest`, three of this package's own rules (`given-in-the-test`, `given-and-then-markers-present`, `no-module-mock`), and nine `vitest/*` rules (`expect-expect`, `max-nested-describe`, `no-disabled-tests`, `no-duplicate-hooks`, `no-focused-tests`, `no-identical-title`, `no-restricted-matchers`, `no-restricted-vi-methods`, `prefer-lowercase-title`), each drawing its finding from a file written with the globals. That specification runs a reduced config (`specs/lint/bun-preset-lint.specification.ts`), not the toolchain's whole profile;
    - argued: oxlint reads every `vitest/*` rule through the one test-call detection those nine go through, so the rules the sample leaves out (`vitest/valid-expect`, `prefer-strict-equal`, `max-expects` and the others the profile arms) read a global call as they do. No fixture holds each of them under the whole profile.
- A Bun test file takes its doubles from the global `vi` (`vi.fn()`, `vi.spyOn()`), never from `mock` or `spyOn` of `bun:test`, which the import law refuses.
- Time: `vitest/no-restricted-vi-methods` sends `vi.useFakeTimers` to `clock.at(iso)`, so `clock` works under `bun test` with the contract it keeps under Vitest. The entry `@jterrazz/test` reads the runner off its mark, never off the runtime: Vitest where a Vitest worker left its state in the global scope, on Node or on Bun, and `bun test` on any other Bun. It loads each runner's module under that runner alone, required at the file its import resolves to, so `bun test` reaches no `vitest` and a Vitest run no `bun:test`, with no top-level `await` to refuse a `require()` of the package. The clock pins through one port with an adapter per runner: `setSystemTime` pins `Date` alone, as Vitest's `toFake: ['Date']` does, and Bun's `vi.useFakeTimers()` takes the scheduler. One difference is kept and stated: Bun does not promise to settle promises between two timers of one `clock.advance()`, so a timer a promise schedules during the advance may fire at the next one ([Time and doubles § Under `bun test`](../reference/time-and-doubles.md#under-bun-test)). Proved by `specs/cli/node/bun.spec.ts`, which runs `bun test`, and Vitest, on Bun 1.4.5 with the packed tarball.
- Gap: CI provisions no Bun. This package's workflow delegates to the shared check of `studio-actions`, which sets Bun up only for a repository locked by `bun.lock`, and this one is locked by npm. Until that workflow takes a Bun version for such a repository, `specs/cli/node/bun.spec.ts` skips where no `bun` is on PATH, each test naming itself `SKIPPED, NOT PROVED` in the report, and the Bun mode is proved on a machine that carries Bun 1.4.5 alone. A `bun` of another version still runs and fails.
- `mockOf()` and `ruleTester()` refuse by name under `bun test`: `vitest-mock-extended`'s deep double fails there at the first nested stub, and `ruleTester()` declares its cases with Vitest. Under Vitest on Bun both work; oxlint's own `RuleTester` refuses that runtime at 1.89.0 and accepts it at 1.98.0.
- The globals are typed by `bun-types/test-globals`, which the project adds to its `tsconfig` types under `typescript.tsconfig`; where the installer hoists nothing the unit declares `bun-types`, which the preset names as loaded so knip does not read it as unused.
- The specifications run on Vitest, so a project on `bun test` writes plain tests; offering them under `bun test` would be a decision of its own.
