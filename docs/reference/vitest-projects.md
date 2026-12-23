# Vitest projects

Every option a test project takes, every default the preset sets, the order projects run in, and what a run leaves on disk. [Set up a project](../start/set-up-a-project.md#the-vitest-config) explains the few lines most projects write.

## How projects are found

A project exists because the tree has its folder:

- **One per folder `specs/<kind>/`**: `specs/api/`, `specs/cli/`, `specs/website/` and the rest.
- **`unit`** over each root that holds a module test: `src/`, `lint/`, or a folder of `specs/` that names no kind.
- **`component`** over the component specs, and each root that holds a rendered test (`*.test.tsx`).

A folder of fixtures or setup and a folder that starts with a dot are never read. `studio.config.ts` only shapes a project; it makes none exist, except one it declares. A tree with no test and no declared project leaves the preset alone in the config.

One departure is already made for every repository, in `src/standard/standard.ts`: the `unit` project runs a worker's files in one module graph (`isolate: false`), because a module test leaves no state behind. A repository whose module tests do leave some states `isolate: true` with its reason.

The derived `vitest.config.ts` reads the `studio.config.ts` beside it. A relative `setup`, `root` or `vite.resolve.alias` target is read from the project root. A project states no `name`, `environment` or `browser`: its helper sets them.

## The project helpers

There is one helper per kind, named by the project's key: `unit`, `integration`, `component`, `website`, `mobile`, `api`, `job`, `cli`, `lint`. Each collects `specs/<kind>/**/*.spec.ts` and carries what its kind needs. They are exported from `@jterrazz/test/vitest` beside `vitestConfig`, for a tool that writes its own config.

Every helper accepts:

| Option                | Does                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `include` / `exclude` | Replace the default globs. A default `exclude` guards the default `include`, so state both or neither                                                          |
| `timeout`             | Raise or lower the 30 s default for this project alone: each test's and each hook's, so the `afterAll` that stops what a slow test started has the same budget |
| `serial`              | Run the project's files one at a time (`fileParallelism: false`), when they share one server, one file, one app                                                |

Then each has its own:

| Helper                                         | Own options                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unit()`                                       | `roots`, when modules are not at the repository root; `isolate`                                                                                   |
| `lint()`                                       | `isolate`, handed `false` by default ([why](../guides/lint-specs.md#one-module-graph-per-worker))                                                 |
| `component()`                                  | `vite`, `wrap`, `viewport`, `clock`, `timezone`, `locale`, `root` ([Component specs](../guides/component-specs.md#the-constructor-there-is-none)) |
| `mobile()`                                     | the simulator the run shares ([Mobile specs](../guides/mobile-specs.md#one-session-per-run))                                                      |
| `cli()`                                        | `literate`, `runner`                                                                                                                              |
| `api()`, `job()`, `integration()`, `website()` | `runner`                                                                                                                                          |

`unit()` and `component()` are a pair. `unit()` collects `**/*.test.ts` outside `specs/`, and `component()` collects `**/*.test.tsx`, so the suffix beside a file decides which project runs it. Called directly, `component()` takes its `root` as an absolute path, since only `vitestConfig` knows where the project sits.

`api()`, `job()` and `integration()` start each service container once and share it across every file of the run ([One container per run](services.md#one-container-per-run)). Docker is needed only by a spec that declares `postgres()` or `redis()`. Without it, each such file fails with one sentence naming Docker, and every other file runs.

### `literate`: who runs the YAML documents

The `cli` project also collects the `<case>.spec.yaml` documents, and needs to know which runner plays them:

```typescript
const cli = {
    literate: { runner: './specs/cli/run.specification.ts' },
    reason: 'the documents run against the runner the run/ specs share',
};
```

### `runner`: files that share one worker

By default the framework, the worker and the modules your specs import are loaded once per worker instead of once per file. `runner` is what makes that safe. It names the module, or the list of modules, the spec files import their runner from, such as `'./specs/api/api.specification.ts'`.

You rarely write it: it is read from the folder, as every specification module directly in it, each after the modules it imports. The files of a worker then share one module graph (`isolate: false`), and each of those modules runs again before every file (`setupFiles`). So every file still boots its own subject and cleans it up.

Two limits follow:

- A spec file imports its runner from the specification itself. A shared helper that imports it would keep the first file's runner.
- A `cli()` project shares its worker only when its documents use one of its runners. A document imports the module `literate` names, and the shared graph would not run another one again.

### A suite that runs only when asked

Use an `exclude` that reads the environment, not a second project:

```typescript
const integration = {
    exclude: process.env.E2E_NETWORK ? [] : ['specs/integration/network/**'],
    reason: 'the network specs reach the internet, which a run turns on with E2E_NETWORK',
};
```

## The order projects run in

Projects run in groups, one group after the other:

| Order | Projects                                                 | Why there                              |
| ----- | -------------------------------------------------------- | -------------------------------------- |
| 1     | `unit`, `lint`, `component`                              | They start no container                |
| 2     | those of the first group that are `serial`               | They run one file at a time            |
| 3     | `api`, `job`, `integration`, `cli`, `website`            | They may start containers              |
| 4     | `mobile`, and those of the third group that are `serial` | The simulator never shares its machine |

Component pages run before any container because a container that starts or stops changes the machine's network addresses, and Chromium then aborts every request in flight ([ADR-023](https://github.com/jterrazz/package-test/blob/main/docs/decisions/023-the-component-pages-run-before-any-container-starts.md)). A container started by something else on the same machine can still do it. `mobile()` leaves the last group when it states `serial: false`.

## What the preset sets

| Setting                                                                 | Value                                                                                                         | Why                                                           |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `testTimeout`, `hookTimeout`                                            | `30_000`                                                                                                      | vitest's 5 seconds do not survive a container boot or a build |
| `retry`                                                                 | `0`                                                                                                           | A flaky test is fixed or deleted; a retry hides it            |
| `restoreMocks`, `unstubGlobals`, `unstubEnvs`                           | `true`                                                                                                        | A spy one test forgets to restore would fail a later file     |
| `exclude`                                                               | vitest's own, `.artifacts/**`, and the `__expected__`, `__fixtures__`, `__requests__` and `__seeds__` folders | What a test stands on is input, never a suite                 |
| `cacheDir`, `coverage.reportsDirectory`, `attachmentsDir`, `outputFile` | under `.artifacts/vitest/`                                                                                    | Everything a tool writes lives at `.artifacts/<tool>/`        |
| `globalSetup`                                                           | update mode, and the run's temp folder                                                                        | Both need a moment before and after the whole run             |
| `maxWorkers`                                                            | the toolchain's share of the machine                                                                          | A run leaves room for the other checks running beside it      |
| `env.NODE_COMPILE_CACHE`                                                | `.artifacts/node-compile-cache/`, as an absolute path                                                         | Every Node process reuses code an earlier one compiled        |

`maxWorkers` is read once and stated on every project. vitest reads the config again for a project with its own server, and refuses one group with two worker counts. A run inside a gate's slice (`TYPESCRIPT_CAPACITY`) stays in it ([How many test runners](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#how-many-test-runners)).

Coverage follows every process a run spawns (`autoAttachSubprocess`), and maps `dist/` back to its sources (`excludeAfterRemap`), so a test that runs the built command counts toward the code it reached. A coverage run compiles without the cache, because a cached script lacks the positions coverage reads. The coverage provider is yours to install.

The preset sets nothing else on purpose. `fileParallelism`, `reporters`, `environment`, other `env` variables and every `include` are true of one project and not of another. The defaults reach every inline project. One given as a glob, a promise or a function is handed back untouched.

## Where a run writes

In the project, only under `.artifacts/`. One line in `.gitignore` covers it, and `rm -rf .artifacts` gives a clean slate:

| Path                                             | Written by                                                      | Lifetime                        |
| ------------------------------------------------ | --------------------------------------------------------------- | ------------------------------- |
| `.artifacts/vitest/`                             | vite's transform cache, vitest's reports                        | Reused across runs              |
| `.artifacts/vitest/coverage/`                    | the coverage provider                                           | Rewritten per coverage run      |
| `.artifacts/vitest/modules/`                     | vitest's transformed-module cache, one per member of a monorepo | Reused across runs              |
| `.artifacts/vitest/sqlite/template-<key>.sqlite` | `sqlite()`'s schema template                                    | Reused until the schema changes |
| `.artifacts/vitest/evidence/<pid>-.../`          | the screenshot of a website or mobile scenario that failed      | Kept until the next run starts  |
| `.artifacts/node-compile-cache/`                 | Node, for the workers and every process they spawn              | Reused across runs              |

Everything else is scratch, in one temp folder per run. Before the first worker starts, the preset creates `jterrazz-test-runs-<uid>/<pid>-...` in the system's temp folder and points `TMPDIR`, `TMP` and `TEMP` at it. Each CLI spec's working folder, the database copies and a browser's profile land there.

The run removes that folder when it ends, and the next run removes the folder of any run that died. A CLI spec's working folder goes sooner, once its test has finished, except under `test.concurrent`, where it waits for the run.

## The environment variables

| Variable                           | What it does                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `TEST_UPDATE=1`                    | Writes the expected values ([Update mode](tokens.md#update-mode-tokens-are-preserved))                   |
| `TESTCONTAINERS_REUSE_ENABLE=true` | Keeps the containers from one local run to the next ([Services](services.md#reused-across-runs-locally)) |
| `TEST_MOBILE_HEADED=1`             | Shows the simulator in a window ([Mobile specs](../guides/mobile-specs.md))                              |

The framework also reads `VITEST_POOL_ID`, which vitest sets, to keep each worker's databases apart.
