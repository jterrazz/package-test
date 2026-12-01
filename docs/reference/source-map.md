# The source map

What each folder of the source holds, what it may import, and why each exception exists. [Architecture](../concepts/architecture.md#the-source-trees) gives the picture; open this page to find where a change goes.

The enforced statement is `FRAMEWORK_LAYERS` in `lint/self/checks/layers.ts`. `lint/self/checks/architecture.ts` compiles it into the dependency-cruiser rules `studio.config.ts` hands the toolchain. This page is a reading of that code, never a second statement of it.

## The trees of `src/`

At the root sit the entry files (`index.ts`, `index.services.ts`, `index.stubs.ts`, each with a `.browser.ts` twin, and `index.vitest.ts`) and their tests in `__tests__/`. A check keeps the list of trees closed.

Every tree may import itself and `lint/kit/`. Unless said otherwise it may also import `chain/`.

### `chain/`

The machinery that composes a specification and knows none. It imports no other tree; its `paths/` reaches `vitest`.

- **At its root**: `defineSpecification`, the contracts of a setup and an action, `perform`, the chain's state, config and computed type.
- **`pause.ts`**: the one wait, and `untilDeadline`, the one deadline poll.
- **`process-alive.ts`** says whether a pid still runs; **`listened-port.ts`** gives the port a server got.
- **`context/`**: `.headers()` and `.with()`, what a file shares.
- **`paths/`**: the stack reader, where a global setup sits, scratch and temp roots, and the runner's module, loaded under that runner alone.
- **`refusals/`**: the messages the product throws ([below](#refusals)).

### `visitor/`

What acts on a screen, one part per section of [The visitor](visitor.md).

- **`verbs.ts`**: `VisitorVerbs`, the verbs every surface shares.
- **`targets/`**: the `Target` type, the roles, the landmarks with `within()` and the walk through its scopes, the modifiers, and how a target is spelled in messages.
- **`matching/`**: the candidates a refusal lists, the table from tag to landmark, and `ambiguous.ts`, the refusal of a target that matches several.
- **`matrix.ts`**: which verb and target each surface offers.

### `expectations/`

How a result is judged. It also imports `vitest`.

- **The base result and its accessors**: `text/`, `disk/`, `table/`, `http/`, `command/`.
- **The goldens and matchers**, the `{{token}}` engine (`tokens/`), update mode (`in-place/`), and `required` and `waitUntil` (`conditions/`).

Three crossings are allowed. `result.ts` reaches `services/database-option`, because a table read names its database by the same rule as a seed. The command accessors reach `services/containers/docker-cli`. The goldens reach how `disk/` names and resolves a path.

### `stubs/`

What the outside world replies. It also imports `msw`.

- **Public, at its top**: `stub.ts`, `exchange.ts`, the builders (`kinds/`), the intercept setup and scope (`intercept/`).
- **`matching/`**: the queue and the route grammar.
- **`delivery/`**: three ways to serve a reply. `same-process/` is msw's server, `browser-page/` is msw's worker, `other-process/` is the stub backend. At its root is what they share: msw's handlers, the stream body on the wire, a request's body as a filter reads it, a reply after its delay, and the one 501 a refused request gets.

It reaches `expectations/tokens/`, because a stub's request filter is an expectation on the outgoing request. There is one grammar of `match.*` and `{{token}}`, never two.

### `services/`

The real infrastructure a run starts. Each service imports its own library, and the tree imports `vitest`.

- **The services record**, postgres, redis, sqlite, processes, seeding, and containers with their startup.
- **`docker-cli.ts`**: the one module that runs `docker`. It says whether a daemon answers, and reads the containers a subject started.
- **`database-option.ts`**: the check that a database is named only when there are several, shared by `.seed()` and `.table()`.

`.seed()` reaches how `disk/` names and resolves a path.

### `disk/`

How a test names the disk, and what a chain lays on it before its action: `file()` and `directory()` (`spec-path.ts`), their resolution from the spec file (`resolved-spec-path.ts`), `.fixture()` and `.link()`, their ports and adapters.

### `clock/` and `mocks/`

`clock/` holds the pinned clock, `.clock()`, the grammar of an instant and the adapter for the process clock. The pinned clock goes through one time port with an adapter per runner: vitest's fake timers, or `bun:test`'s. It imports `vitest`. `mocks/` holds `mockOf()`, the one double of a port. It imports `vitest` and `vitest-mock-extended`.

### `specifications/`

What is tested, one folder per constructor. It may import every tree above, and each specification its own library.

| File                             | Holds                            |
| -------------------------------- | -------------------------------- |
| `<specification>.face.ts`        | The names it publishes           |
| `<specification>.composition.ts` | Its setups, actions and adapters |
| `<specification>.handle.ts`      | The constructor                  |
| `<specification>.project.ts`     | Its vitest project               |

Beside them sit its concept folders (`request/`, `server/`, `routes/`, `deployed/`, `documents/`, `render/`, `device/` ...). The lint specification also holds `rule-tester.ts`. At the root of the tree, `specification.ts` gathers the seven as one record.

A deployed API is a second composition, `apiDeployedDefinition` in `src/specifications/api/deployed/deployed.composition.ts`. `component`, which has no constructor, is opened by its page face, `src/specifications/component/component.face.browser.ts`.

A chain's type is computed from its list of setups (`src/chain/chain.ts`) and published as an interface, so a compiler message prints its name.

### `vitest/`

What every vitest project receives. It imports `vitest` and update mode's setup, never a specification.

- **`preset.ts`**: the root config.
- **`project.ts`**: the defaults every project is built on, and `specificationProject`.
- **`unit.project.ts`**: `unit()`.

They wire the global setups their owners provide (`expectations/in-place/`, `chain/paths/temp-root`). A specification's own setups (`services/containers/`, `specifications/mobile/session/`) ride on its project. A `<specification>.project.ts` reaches `vitest/project`, because the config runs only in vitest's main process and never in test code.

### `standard/`

The defaults of the `test` section, as data: `standard.ts`, which the `test()` preset hands on as written. It imports `@jterrazz/typescript/config` and nothing of the tree ([the toolchain's own standard](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/configuration.md#the-standard)).

## The entries

An entry publishes and does nothing else.

- **`src/index.ts`** re-exports each specification's face and the modules of the other trees.
- **`src/index.services.ts`** publishes the services, and **`src/index.stubs.ts`** the stubs, their builders and `intercept()`.
- **Each has a browser twin** that publishes the same types (`export type *`) and every value a page can run. The page values of all three live in `src/index.browser.ts`, and the other two re-export them. The toolchain writes the shared chunks of two page builds beside Node's, under the same names, so page code split across three builds would be overwritten.
- **`src/index.vitest.ts`** publishes the project helpers and the preset, builds `vitestConfig` from them, and hands the preset the plugin that runs YAML documents. That way `vitest/` never reaches a specification.

`specs/cli/node/names.spec.ts` reads the packed tarball and fails a value the page build lacks. The check runs one way: a page build may carry a value Node's does not.

## The trees of `lint/`

`lint/` is split by audience first.

| File or folder     | Holds                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------- |
| `index.oxlint.ts`  | What ships at `./oxlint`: the plugin, `recommendedRules`, `materialAt`, `testPackageOf` |
| `index.config.ts`  | What ships at `./config`: `test()` and the `TestSettings` type                          |
| `index.checker.ts` | The private import `#checker`: the checks the toolchain runs                            |
| `consumer/`        | What every project is held to                                                           |
| `self/`            | What only this repository is held to, never shipped                                     |
| `kit/`             | What both are built with                                                                |

`test()` hands a project its section's defaults, its oxlint rules, its import and naming rules, and the sections it owns of `.studio/baseline.json`. The checker is what `typescript check`, `fix` and `baseline` run.

**`consumer/`** holds declarations and nothing else:

- `catalogue/`: one row per rule in `manifest.json`, read by `manifest.ts`; the families, the chapter's markers, the table that picks a kind of test.
- `rulebook/`: the preset, and the options it sets on upstream rules, one file per upstream plugin.
- `rules/`: the oxlint rules, `rules/<family>/<name>.ts` beside its test, assembled by `plugin.ts`.
- `checks/`: one file per checker pass, listed by `checker.ts`, with the fixes `--fix` applies.

**`self/`** has the same shape: `catalogue/`, `rules/`, `checks/` (the layer map, the library owners, the source locks), `corpus/` (the meta-tests). `self.cli.ts` runs the self checks and writes the generated tables. `preset.ts` is the `self()` preset, and `plugin.ts` its plugin.

**`kit/`** is what this package adds to the rules kit it reads from `@jterrazz/typescript/rules`:

- `project/`: how a rule reads a spec tree. The module parser, a file's role, the subject, the siblings, the YAML documents, the specs roots.
- `baseline/`: the `test` section of `.studio/baseline.json`, the checker's counts and the route key the run keeps.
- `checker/`: what a check spots and how it becomes a finding, the oxlint run, the rewrites a fix makes, the passes.
- `catalogue/`: a row's channels, specifications and reaches, and the page they are rendered into.

### Two laws keep the audiences apart

**Declarations only.** `consumer/` and `self/` hold a rule, a check, a decision on an upstream rule, a catalogue entry, or their tests. A module there hands another no function but one named for its file. Shared code belongs to `lint/kit/`.

**The kit knows no declaration.** It is handed the rows, the page, the families and the checks by an entry at the root of `lint/`.

Imports then go one way:

| From                                      | May import                                   |
| ----------------------------------------- | -------------------------------------------- |
| `kit/`                                    | Nothing of `consumer/`, `self/` or an entry  |
| `consumer/catalogue/`                     | `kit/`                                       |
| `consumer/rulebook/`, `rules/`, `checks/` | The catalogue and `kit/`, never each other   |
| `self/catalogue/`                         | `kit/` and the consumer catalogue it extends |
| An entry                                  | Any of them                                  |

A catalogue's own tests may read the declarations they audit. The toolchain's base preset carries this law for every repository with a `lint/` tree. This one sets a single difference aside, under `optOuts` in `studio.config.ts` with its reason: the self folders other than the catalogue read each other, because the meta-tests import what they audit.

### Between `lint/` and `src/`

The shipped `lint/` never reads the product. `self/`, never shipped, may, since it judges it. `src/` imports `lint/kit/` and nothing else of `lint/`. The laws print as `architecture/src-reads-no-declaration` and `architecture/shipped-lint-reads-no-self`.

What both need has one owner, in `lint/kit/` or the kit under it:

- the folder names a test stands on, the walk from the root and the git tree;
- the grammar of a `<case>.spec.yaml`, the token kinds, the stub kinds, the law on relative paths;
- the `test` section of the settings, the paths of what a run writes, the key of route coverage;
- the four-part message a finding and a run-time error both print.

### Refusals

An error thrown at run time belongs to the product. In `src/chain/refusals/`, `refusal()` builds the four-part message from a rule's row or from a lesson that names its page. `invariant()` is the one message for what only the framework can cause. `rows.ts` holds the refusal rows, the run-time part of the catalogue.

## The rules beyond the layers

`ARCHITECTURE` holds more than layers, each rule named at the import it refuses:

- `specification-imports-no-other-specification`: one kind never imports another.
- `specification-entered-by-its-face*`: a concept folder is reached only from inside its specification, and the entries come in through the face.
- `library-*-has-one-owner`: `playwright` belongs to `src/specifications/website/`, `webdriverio` to `src/specifications/mobile/`, `msw` to `src/stubs/delivery/`, `pg` to `src/services/postgres/`.

A Node builtin is no library, and each part spawns only the program its own concept owns ([ADR-009](../decisions/009-node-builtins-are-not-libraries.md)).

What an import graph cannot express is held by the passes under `lint/self/checks/`: the closed list of trees, the ways into `stubs/` (`DELIVERY_READERS` declares them), and folders named for a concept rather than a role. [Test](../guides/test.md#the-packages-own-rules) lists each.

Where a grant names a subpath such as `@jterrazz/typescript/config`, the whole package is granted, because the tool judges where an import lands and a package's subpaths land in one folder. Only a subpath with a folder of its own, such as `vitest/browser`, keeps a separate owner.

### Where test code is the product

`no-test-code-in-production` keeps test material out of a project's production code. This package's product is test tooling, so the rule is turned off by path in these places: `vitest/` and its entry, each specification's project, the run's global setups, the component's page, the website's playwright adapter, `stubs/delivery/`, the clock, the doubles, the scratch folder, the goldens and update mode.

Everywhere else it holds. That is why a constructor is named `<specification>.handle.ts`, a suffix the rule does not read as test material. No module a bundle is built from may be test material, which the `package-exports` meta-test reads from the source maps.

### If vitest were replaced

The change would touch `vitest/`, its entry, the specifications' projects and the component's page. It would also touch the four pieces built on vitest itself: the clock's vitest adapter (`vi`), the scratch folder (`onTestFinished`), the doubles (`vitest-mock-extended`) and the goldens, registered on vitest's `expect`. Nothing else.

## How `dist/` is built

`typescript build` reads the manifest and the names of the modules loaded by path.

- **ES modules only**: `index`, `services`, `stubs`, `vitest`, and `checker` (the private `#checker`).
- **Both formats**: `oxlint`, because oxlint loads it from a project that may be CommonJS.
- **Global setups** that vitest loads by path, each a `*.global-setup.ts` shipped under its own name.
- **No command.** The package ships no CLI.

The repository's own programs (`schema`, `route-split`, and the `self` program) are built into `.artifacts/dev/` and never reach `dist/`.

The page entries resolve to `dist/browser/index.js`, `dist/browser/services.js` and `dist/browser/stubs.js`. `types` is stated once, for Node's build, so both share one type surface. The root loads no service constructor and no stub builder. It still carries the startup a specification runs over the services it is handed.

`docs/` and `schema/` ship too, `docs/` without the two parts that belong to this repository alone ([Release](../guides/release.md#what-leaves-the-tree)). `schema/spec.schema.json` and several tables of this manual are generated from the code, and meta-tests hold them fresh ([Develop](../guides/develop.md#what-a-change-owes)).
