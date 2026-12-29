# The test suite

How this repository's own suite is laid out: its specimens, its lint specs, the checker's command line, mutation, coverage, and how a run is split. [Test](https://github.com/jterrazz/package-test/blob/main/docs/guides/test.md) is the guide for a day of work; this page is for looking something up.

## The tree

```text
specs/
├── api/
│   ├── api.specification.ts
│   ├── intercepts.specification.ts
│   └── intercept/
│       ├── exhausted.spec.ts
│       └── __setup__/stubs/
├── website/
│   └── visit/
├── __fixtures__/
└── __setup__/
```

A kind's runners sit at its root, and its tests one folder down. That folder is a capability, and each file is one aspect of it. What several kinds share sits at the root, reached by `../../__fixtures__/...`.

Every project comes from the published helpers, so `--project api` means the same tree here as anywhere. `studio.config.ts` states how `cli`, `component` and `mobile` depart from the default, with their reasons.

### The specimens

Each sample app sits with the only kind that reads it, or in the shared pool:

| Where                          | Specimens                                                                                                                                                                                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api`                          | `specimen-api-outbound`; `specimen-api-deployed`, the servers and certificates of the `url` specs                                                                                                                                                        |
| `job`                          | `specimen-job`                                                                                                                                                                                                                                           |
| `website`                      | `specimen-website`, `specimen-website-backend`                                                                                                                                                                                                           |
| `cli`                          | `specimen-cli`, and its `-docker`, `-go`, `-vitest` and `-literate` variants                                                                                                                                                                             |
| `integration`                  | `orders`, the module its specs call                                                                                                                                                                                                                      |
| `specs/__fixtures__/` (shared) | `specimen-api`, which also carries the jobs; `specimen-mobile`; `member-workspace`; and trees the lint specs share with the checker's command line: `file-suffix-matches-place-placement`, `no-unused-ground`, `no-unused-ground-ok`, `spec-document-ok` |

The `broken-*` trees, in `specs/api/services/__fixtures__/`, are for failures of the infrastructure. A lint rule keeps its trees in its own `specs/lint/<rule-id>/__fixtures__/`.

### Specs with no specimen

They are filed by their author rather than by a sample's capability:

- `specs/integration/services/` calls the postgres and redis handles directly. What a handle answers before it reaches a container, and the adapters the entry does not publish (`TestcontainersAdapter`, `RunSetupContainer`, `ServiceContainer`), are module tests in `src/services/containers/__tests__/`.
- `specs/api/services/initiation-errors.spec.ts` never starts its runners. It hands a `broken-*` tree to its services as their root.

`specs/mobile/appium/` holds the spec of a run's one session, although it drives vitest through the CLI runner: `appium` is a capability of the mobile kind alone.

### The component tree

A rendered unit and its test are neighbours in `specs/component/`, since a specs tree holds no `__tests__/`. It is not ground, because the test stands beside the unit.

One test file asks about one capability. A claim about a second one gets a second small unit, in that capability's folder: `valued/` and `selected/` each hold a field of their own. What a test only passes through does not count, such as the `<StrictMode>` around a hook. `intercept/page-surface.test.tsx` also carries `mockOf` and `waitUntil`, which have no row for components.

### The mobile double

`specs/__setup__/appium/` is a WebDriver server that answers as Appium's driver does. It draws the sample app from a description, `specs/__fixtures__/specimen-mobile/specimen.ts`. `make test-mobile` runs the same specs on a simulator with the same app in SwiftUI. A spec green on one and red on the other shows a gap in the double. What it needs is in `specs/__fixtures__/specimen-mobile/README.md`.

## The lint specs

They run the real oxlint, the real checker and the preset's real passes over sample trees, and compare the whole report. Each rule has `specs/lint/<rule-id>/<rule-id>.spec.ts`, on one of five runners:

| Runner                              | Runs                                               |
| ----------------------------------- | -------------------------------------------------- |
| `lint.specification.ts`             | Both plugins, every rule on                        |
| `checker-lint.specification.ts`     | The conventions checker                            |
| `self-lint.specification.ts`        | The passes only this package runs                  |
| `preset-lint.specification.ts`      | The laws of the `test()` preset                    |
| `self-preset-lint.specification.ts` | The same preset, with this package's own name rule |

A report names each finding at its `file:line:column`. A meta-test asks every rule and every pass for a spec, and for a golden naming where it fires. `meta/` holds the test of the rules' reach, and `kitchen-sink/` runs the checker over everything at once.

Change a message in the code and regenerate its golden. One edited by hand asserts your typing.

## The checker's command line

`typescript check`, `fix` and `baseline` run the conventions checker for you. This is what they pass it, for whoever maintains it. The exact output is in `specs/cli/checker/` and `specs/cli/baseline/`.

- **A path** is read for what it is. A folder with a `specs` segment below its project root is walked as a tree. Anything else is a project root: every `specs/` tree below it is read, and every workspace member. A root with no `specs/` tree is refused, since there was nothing to do.
- **`--member <dir>`** runs the member pass over one member. When the root lists no `test()` preset, it also walks that member's own specs ([The member pass](linting.md#the-member-pass)).
- **`--format json`** prints `[{ column, line, message, path, rule }]` and nothing else. The exit code is still the verdict. `rule` is the key the ratchet counts, `jterrazz-check/<name>`.
- **`--verbose`** adds what ran, and where the run stood.

## Mutation in detail

`make mutation` runs `typescript mutation`. The changed lines are the ones not committed yet. On a clean tree, they are the branch since it left the default branch, and in CI the push or the pull request.

A process a spec starts receives the active mutant and reports the ones it ran. So a mutant in the built package runs against the specs that reach it, not against all of them. A mutant in a table built at load time runs against the tests of the files that load it, and the suite judges what they let live ([why](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#what-a-module-test-cannot-say-of-a-table)).

The [candidate reader](../../src/visitor/matching/__tests__/candidates.test.ts) has one job a browser example cannot prove. Given two controls and a limit of one, the second control throws if anything reads its attributes. The total includes both controls. Only the first supplies a description. A second case gives a button and a link the same ten characters of visible text. The link's URL takes precedence over its anchor name. These custom limits exercise the page function in the process where mutation runs. Playwright copies the function into the page without the surrounding module. The [website case](../../specs/website/within/ambiguity.spec.ts) checks the real refusal for eleven matching controls.

Some code no Node project can reach, so its mutants count as run by no test:

- **The plugin that reads YAML documents** (`src/specifications/cli/documents/literate-plugin.ts`). It runs in vitest's main process, before any test.
- **Code that only runs in a page**, such as `src/chain/refusals/node-only.ts` or the viewport of a component.
- **The mobile global setup** (`src/specifications/mobile/session/mobile-session.global-setup.ts`). It runs in the main process, beside a simulator.

What each kind of project leaves unmeasured is [the toolchain's](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#what-each-kind-leaves-unmeasured).

## What coverage counts

`npx vitest --run --coverage` uses v8, the runtime's own counter, and writes three reports under `.artifacts/vitest/coverage/`: `text` for you, `html` to follow a line, `json-summary` for a program.

It counts the processes the suite starts. A document that runs the checker loads `dist/checker.js` in a child, and v8 merges what it ran. Source maps then take each bundle back to `lint/` and `src/`, so no bundle counts as a file.

It leaves out `node_modules/`, since react-dom alone is 19,000 statements, and `specs/`, the fixtures, the type-only files and the config files.

There is no coverage floor. This repository had one until October 2026, and replaced it with mutation, which names the assertion that is missing.

## What CI runs

`.github/workflows/check.yaml` runs on every push to `main` and every pull request. It restores `.artifacts/`, then runs `make build`, `make lint`, `make test` and `make mutation`, in that order, since lint loads what the build wrote. `make check` runs the same four on your machine. The steps come from the shared workflow of [studio-actions](https://github.com/jterrazz/studio-actions), which does not split the run.

## Split a run

```bash
make test SHARD=1/3
make test SHARD=2/3
make test SHARD=3/3
make test-merge
```

Each shard writes its results to `.artifacts/vitest/blob/blob-<index>-<count>.json` and its routes to `.artifacts/vitest/routes/shard-<index>-<count>/`. A shard does not judge [route coverage](route-coverage.md), because it saw only a part. `make test-merge` reads them all, then judges the routes (`node .artifacts/dev/route-split.js`).

- **Both folders must hold one split only.** A whole `make test` empties them. Before a split with another count, run one, or remove both folders.
- **A merge that finds no shard's routes fails**, rather than passing without judging.
- **A shard filtered with `-t`** is marked partial, and the merge then prints `api routes: not judged` and names it.
- **Each shard empties its own folder first**, so an earlier split leaves nothing behind.
