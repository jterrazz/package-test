# Upgrade to a new major

For each major version, this page lists what your project wrote before and what the new version asks for. Start from the version you have and take the majors one at a time.

A major ships no automatic migration and does not recognise the old spellings ([ADR-014](https://github.com/jterrazz/package-test/blob/main/docs/decisions/014-a-major-carries-no-bridge-from-the-one-before.md)). You change the code by hand, and the new rules name each leftover. Each release has its notes on [GitHub](https://github.com/jterrazz/package-test/releases); the package keeps no changelog file.

## From 18 to 19

| What an 18 project wrote                   | What 19 asks for                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| its `test` section in `jterrazz.config.ts` | the same section in `studio.config.ts`, read with `@jterrazz/typescript` 12 or later |
| a ratchet under `.jterrazz/`               | the same files under `.studio/`                                                      |
| the `jterrazz-test` skill                  | `studio-test`                                                                        |

The lint plugin and every rule id keep their names (`jterrazz/...`), so no suppression changes.

## From 17 to 18

| What a 17 project wrote                                                  | What 18 asks for                                                                                                                                         |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineSpecConfig()` and its `SpecConfig` type, in a hand-written config | the derived one-liner, `await vitestConfig(import.meta.url)`, over `test.projects` ([The vitest config](../start/set-up-a-project.md#the-vitest-config)) |
| the `SpecificationConfig` type                                           | nothing in its place: it was the intersection of five chain configurations, and no constructor takes it                                                  |
| `component()` called directly, reading its root off the caller's file    | `component({ root })`, an absolute path; a project `vitestConfig` builds is handed its root as before                                                    |
| a strict-stub test matching `declared backend: no stub matches`          | `strict stubs: unmatched request`, the one wording every delivery answers an unmatched request with                                                      |
| `vitest` and `@vitest/browser-playwright` below 5.0.4                    | both at 5.0.4 or later, in one install ([What to install](../start/set-up-a-project.md#what-to-install))                                                 |

## From 16 to 17

| What a 16 project wrote                                                                                                  | What 17 asks for                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@jterrazz/typescript` ^10                                                                                               | ^11, released first; its own migration is [its Release Which number moves](https://github.com/jterrazz/package-typescript/blob/main/docs/guides/release.md#which-number-moves)                                                                           |
| a hand-written `vitest.config.ts`                                                                                        | `test.projects` in `studio.config.ts`, and the derived one-liner `typescript fix` writes ([The vitest config](../start/set-up-a-project.md#the-vitest-config))                                                                                           |
| the `jterrazz-test-check` bin, chained after `typescript check`                                                          | `presets: [test()]`; `typescript check`, `fix` and `baseline` run the checker                                                                                                                                                                            |
| a bare name: `.seed('two-users.sql')`, `.request('create-user.http')`, the `$`-prefixed alias of the shared fixture pool | a path from the spec file, `file('./__seeds__/two-users.sql')` or `directory(...)`; the shared ground is the special folder of its role at the specs root, `specs/__seeds__/`, `specs/__fixtures__/` and the rest, reached by the path that climbs to it |
| `defineContract()`, `defineContracts()` and the `Contract*` types                                                        | `defineStub()`, `defineStubs()` and the `Stub*` types ([Stubs](../reference/stubs.md))                                                                                                                                                                   |
| `specification.jobs()`, its `jobs` runner and the `jobs` folder under `specs/`                                           | `specification.job()`, the `job` runner and `specs/job/` ([Job specs](../guides/job-specs.md))                                                                                                                                                           |
| field probes with no whole comparison, the matcher of a table's rows, an api or job `<case>.spec.yaml`                   | one `toMatch` of the whole result, written in the test or in a `file()` ([Assertions](../reference/assertions.md)); documents stay for cli and lint specs                                                                                                |
| a rule id, in a config, a suppression or a ratchet key                                                                   | its new name, stated as its requirement ([Linting The rule catalogue](../reference/linting.md#the-rule-catalogue)); a directive naming an old id is reported as dead                                                                                     |

## Next

- [Set up a project](../start/set-up-a-project.md): the packages and settings the current version expects.
- [Linting](../reference/linting.md): how to read the findings an upgrade brings.
