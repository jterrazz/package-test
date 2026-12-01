# ADR-025: A project run by `bun test` declares its runner

**Status:** Proposed
**Date:** 2026-12-01

## Context

The owner's port of spwn to TypeScript on Bun runs its tests under `bun test`, whose API is the module `bun:test`: the engine uses `bun:sqlite` and `Bun.listen`, which Vitest on Node cannot load. On 2026-12-01 he ruled that his packages evolve for it ("Oui, on fait évoluer les paquets").

The trial (spwn's `spike/bun`) met three Vitest assumptions on such a project:

- `vitest/prefer-importing-vitest-globals`, armed on every test file by the toolchain's rulebook, reads a `bun:test` import as no import, and its fix wrote `import { expect, test } from 'vitest'` beside it in four files: nine redeclarations, and `vitest` unlisted for knip.
- The `test()` preset derives a `vitest.config.ts` no runner of the project reads.
- The `no-second-test-runtime-runner` law names Vitest as the one runner, and `one-describe-per-file`'s fix took `describe` from `vitest`.

oxlint 1.89.0's Vitest and Jest rules read no call imported from `bun:test` as a test (`no-focused-tests` and `expect-expect` stay silent on a focused test and on one with no assertion), so switching off the import rule removes nothing that judged such a file.

## Decision

A project run by `bun test` says so on the preset, `test({ runner: 'bun' })`, a closed choice of `'vitest'` (the default) or `'bun'`. The runner is never guessed from the dependencies, since a project on the `bun` platform may still run Vitest.

On `'bun'`, the preset derives no `vitest.config.ts`, switches `vitest/prefer-importing-vitest-globals` off over the globs the rulebook arms it on, and refuses `vitest`, `@vitest/*`, `jest` and `@jest/*` in a test file, its fix naming `bun:test`. Every other law, rule and check stays as it is.

Whatever the declaration, `one-describe-per-file`'s fix joins the import of the runner the file already names, `bun:test` or `vitest`.

## Consequences

- A Bun project keeps the conventions with no Vitest in its tree, and the fixer no longer writes a second runner's import.
- The specifications run on Vitest, so a project on `bun test` writes plain tests; offering them under `bun test` would be a decision of its own.
- Until oxlint reads `bun:test` imports, a project on `bun test` has no `no-focused-tests` or `expect-expect`.
