# The spec tree

Where every test file goes, how its folder is named, and where the files it shares live. [Conventions](../concepts/conventions.md) gives the reasons; this page is for looking things up.

## The naming table

| Thing           | Where and how it is named                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Specs root      | `specs/`, one folder per kind: `api/`, `job/`, `cli/`, `integration/`, `website/`, `mobile/`, `lint/`                                   |
| Specification   | `specs/<kind>/<name>.specification.ts`, at the root of the kind                                                                         |
| Runner          | `api`, `job`, `cli`, `integration`, `website`, `mobile`, `lint` (`no-runner-alias`)                                                     |
| Spec file       | `specs/<kind>/<subject>/<aspect>.spec.ts` (`file-suffix-matches-place`)                                                                 |
| Spec document   | `<case>.spec.yaml`, beside its spec, never under `__expected__/`                                                                        |
| Module test     | `__tests__/<file>.test.ts`, in the folder of `<file>.ts`                                                                                |
| Component test  | `__tests__/<file>.test.tsx`, in the folder of `<file>.tsx`, or of the `<file>.ts` of a hook or a DOM function; beside it under `specs/` |
| Module fixtures | `__tests__/<file>.fixtures.ts`, typed exports                                                                                           |
| Setup           | `__setup__/<meaning>.ts`                                                                                                                |
| Test adapter    | `__setup__/<port>.adapter.ts`                                                                                                           |
| Stubs           | `__setup__/stubs/<name>.stubs.ts` groups them; `__setup__/stubs/<kind>/<name>.ts` holds one, kind being `http`, `openai` or `anthropic` |
| Stub data       | `__fixtures__/<name>.json` when served; `__setup__/stubs/<kind>/<name>.request.ts` when matched                                         |
| Request         | `__requests__/<name>.http`; a body is `__requests__/<name>.<ext>`                                                                       |
| Seed            | `__seeds__/<name>.sql`, never SQL written in a test                                                                                     |
| Fixture         | `__fixtures__/<name>`                                                                                                                   |
| Expected value  | `__expected__/<name>.<ext>`, or `__expected__/<name>/` for a tree                                                                       |
| Service key     | the service's own name: reports print it, and its kebab-case form is the folder of its init script                                      |
| Environment     | `TEST_UPDATE`                                                                                                                           |

Module fixtures are the one name a module's tests share code through outside `specs/`. Only a test or a file under `__tests__/` imports them (`fixtures-imported-by-tests-only`). What the module tests of several folders share sits in the `__tests__/` of the lowest folder they share (`test-in-its-tests-folder`). Under `specs/`, a `*.fixtures.ts` is refused, because a fixture there is data.

A test adapter is named for the port it replaces, whatever its class is called: `class FixedTickerSource implements TickerSourcePort` is `ticker-source.adapter.ts`. The rule `adapter-named-for-its-port` reads a class that implements a type imported from outside `specs/`. A replacement built another way is for review to name.

## The subject, and its standard name

The subject is what the file's chains reach: a method and a route, a job, a command, a page, a journey. A file reaches one (`one-subject-per-spec`), and its folder is derived (`spec-in-subject-folder`):

| Subject                         | Folder                        |
| ------------------------------- | ----------------------------- |
| `GET /events`                   | `events/list/`                |
| `GET /events/:id`               | `events/get/`                 |
| `POST /events`                  | `events/create/`              |
| `PUT` or `PATCH /events/:id`    | `events/update/`              |
| `DELETE /events/:id`            | `events/delete/`              |
| `GET /events/:id/timeline`      | `events/timeline/`            |
| `GET /health`, a singleton      | `health/get/`                 |
| `GET /market/:symbol/chart`     | `market/chart/`               |
| a method-less route, `ALL /mcp` | `mcp/`, whatever the verb     |
| a job                           | `specs/job/<job>/`            |
| a cli command, `spawn shop`     | `specs/cli/<word>/`, `spawn/` |

How it is derived:

- **Collections.** A GET on one segment lists a plural noun and gets anything else.
- **Parameters.** A segment is a parameter when the chain writes the route's template, `.get('/market/:symbol/chart', { params: { symbol: 'btc' } })`. It is also one when it is not lowercase words: `42`, `AAPL`, a template hole.
- **An ambiguous word.** In `/indicators/btc/chart`, `btc` may be a value or part of the route. The rule files no folder from it. It asks for the template, or for `{ params: {} }` when the word is the route's own.
- **Collections English does not mark.** Name them in `studio.config.ts`: `test: { collections: ['data', 'people'] }`. `GET /data` is then `data/list/`.
- **Routes taken on any method.** Name them too: `test: { methodless: { '/mcp': 'the MCP transport answers GET and POST' } }`. A POST and a PUT to `/mcp` are then one subject, `mcp/`. The API run holds this list to the app's own routes ([A route taken on any method](route-coverage.md#a-route-taken-on-any-method)).
- **Commands.** A command is its first word, so an argument is never read as a subcommand. A runner whose commands take several words declares them: `specification.cli(bin, { commands: ['db', 'migrate'] })`. `exec('db migrate --dry-run')` is then `db/migrate/`.
- **Pages and journeys** have no standard name. The file reaches one, and you name its folder.

### How a file is split

`typescript fix` splits a file that reaches several subjects. Each test leaves with the imports and constants it reads. The fix does it whole or not at all: where it would have to guess, or would write fewer tests than it read, it leaves the file and the finding says why ([the rule](linting.md#one-subject-per-spec)).

What two of the new files both read is moved, exported, into `<lowest common folder>/__setup__/<aspect>.ts`. A declaration that builds a `file()` or a `directory()` stays in each file that reads it, since a path is built in a test.

A test that reaches two subjects cannot be cut. It states what it stands on with a seed, rather than with a second action.

## The aspect

The file name is the question asked of the subject, in kebab-case, and the file's one `describe` repeats it (`one-describe-per-file`). A failure's first word then names its file. The rule `spec-named-for-its-aspect` refuses `misc`, `other`, `basic`, `general`, `more`, `edge-cases`, `tests` and `main`.

For an API, reach for these first. They are advised, not enforced:

| Aspect       | Asks                                            |
| ------------ | ----------------------------------------------- |
| `pagination` | the pages, their size, their cursor             |
| `filters`    | what a query parameter narrows                  |
| `sorting`    | the order a list comes back in                  |
| `language`   | what the `Accept-Language` of a request changes |
| `validation` | what a malformed request is refused with        |
| `not-found`  | what an unknown id answers                      |
| `auth`       | who may, and what the others get                |
| `shape`      | the whole response of the ordinary case         |

A module test's `describe` names the export it is about, read from the module: `describe('LocaleNote', ...)` in `__tests__/locale-note.test.tsx`. Which export answers is in [the rule's row](linting.md#one-describe-per-file). A test that names no module is titled with its base name.

Two limits keep a file readable:

- **A file holds at most 400 lines** (`spec-file-within-line-limit`). Past it, the tests usually group by the start of their titles: cut there.
- **A test's body holds at most 60 lines** (`test-body-within-line-limit`). The value it compares does not count, since that is the claim and not a gesture. The toolchain's cap on function length skips test files, because the one `describe` is a function as long as the file.

## The special folders

The list is closed (`special-folder-in-closed-list`, `reserved-folder-in-closed-list`):

- **`__setup__/`** holds TypeScript that prepares tests: an adapter, a shared value, a helper, stubs. Never a test, never data. Every module under `specs/` that is no spec, test or runner lives in one (`spec-code-in-setup-folder`).
- **`__fixtures__/`, `__expected__/`, `__requests__/`, `__seeds__/`** are the **ground**: material a test names by its path. They are reserved wherever a test stands on a file, under `src/` too. The toolchain and vitest ignore all four at any depth, and production code imports nothing from them (`no-test-code-in-production`).

What the checker does with a near miss:

| You have                                                                                  | The fix names                                   |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `__mocks__/`, `__snapshots__/`, `__helpers__/`, a subject starting with `_`               | The closed list                                 |
| `_setup/`, `_fixtures/`, `_expected/`, `_requests/`, `_seeds/`                            | The same word with two underscores on each side |
| `_shared/`                                                                                | The special folders at the root of `specs/`     |
| `setup/`, `seeds/`, `requests/`, `expected/`, `fixtures/`, `doubles/` with no test inside | Its special folder                              |
| `shared/` with no test inside                                                             | The special folders of the folder around it     |
| Data inside a `__setup__/`                                                                | The ground folder of its role, beside it        |

Inside `__setup__/`, folder names are the code's own. `docker/` sits at the project root, outside `specs/`, and the rule leaves it alone.

## The root of `specs/`

It holds the kinds, the special folders of what the kinds share, repository suites, and nothing else (`specs-root-holds-specifications-and-shared`).

A kind's folder holds its runners at its root, then subject folders, specs and special folders. Any other folder holds subject folders, specs and special folders. A runner lives at the root of its kind in every tree (`specs-at-declared-depth`).

A seed two kinds share is `<specs>/__seeds__/catalog.sql`, reached as `../../__seeds__/catalog.sql`. Under `<specs>/__fixtures__/__seeds__/` it would be a fixture by its first folder, and `verb-reads-its-ground-folder` refuses it.

## Where a shared file lives

**In the special folder of the lowest folder all its readers share.** One leaf reads it: beside that leaf. `events/list/` and `events/get/` read it: `events/__seeds__/`. Several kinds read it: `specs/__seeds__/`. The law is the same for data (`ground-shared-or-inline`) and for helper code (`setup-module-at-lowest-common-folder`). Where a file sits then says what a change to it reaches.

**A file exists only when it is shared.** `typescript fix` applies both halves:

- **One reader: write the value in the test**, whether it is an expectation, a request or a body.
- **Unless it cannot be written there**: a directory tree, a binary file, or a text opening on a line break whose lines share an indentation, which the comparison would strip.
- **Or it is too long**: over 30 lines for a request or a body, over 150 for an expectation. The caps work both ways, so a longer value written in a test moves to a file.
- **A fixture and a seed are always files.** SQL is never written in a test.
- **Every reader counts where it stands**: a test at its folder, a runner at the root of its kind, a `__setup__/` module at the folder that owns it.
- **A reader outside `specs/` keeps the file where it is.** That is a module test, the Makefile or the vitest config, naming it by a relative path, by pieces `named-path-exists` reads, or by a path from the project root.

**A copy is one file waiting to happen.** Two leaves holding the same bytes under the same role are refused (`no-duplicate-ground`). When the names match, `typescript fix` moves one up, deletes the others and rewrites the paths. When they differ, you pick the name. Two files that will diverge tomorrow diverge that day.

**A path climbs, and never crosses.** `events/list/` may read `../__seeds__/` of `events/`. A leaf that reaches into a sibling's files is an error (`no-reach-into-sibling-ground`).

**The verb and the folder agree** (`verb-reads-its-ground-folder`), and **what a path names exists** (`named-path-exists`). The second rule also reads a path built from literal pieces, `resolve(import.meta.dirname, '..', 'fixtures', 'gone')`. A lone bare piece is skipped, since it is as often a folder the test creates.

**A path is built in the test that reads it.** It resolves from the calling file, so a helper takes the `file()` as a parameter (`paths-named-in-the-test`). When a fix moves a file, it rewrites every whole relative path that named it. A path built from pieces, or written inside a command, is yours to rewrite, and `named-path-exists` points at it.

## The depth of the tree

```jsonc
// in the lint config
"jterrazz/specs-at-declared-depth": ["error", { "depth": "specification-domain" }]
```

| `depth`                  | The tree                                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `'specification-domain'` | The default: `specs/<kind>/<domain>/<aspect>.spec.ts`. An API or CLI domain may be several folders, such as `events/list/` |
| `'specification'`        | A spec at the root of its kind, or one domain down, never deeper                                                           |
| `'mirror'`               | The tree copies another structure, such as a command tree: any depth from 1, named `<dir>/<dir>.spec.ts`                   |
| `'off'`                  | No check of depth, for a tree guarded by something stronger                                                                |

State the shape you have, rather than switching the rule off.

One clause holds in every mode: a folder named `__fixtures__/`, `__expected__/`, `__requests__/` or `__seeds__/` is never a kind, a domain or a suite, so no spec lives in one. One pairing is let through. Ground may be code, such as a small program the specs run, and that code may carry its test beside it: `<module>.test.ts` next to its `<module>.ts`.

## A repository suite

A suite covers a tree of files rather than a product served through an entry. It is a first-level folder of `specs/` that is not a kind's name.

```text
specs/
└── surface/          what it publishes
    └── package/
        ├── tarball.test.ts
        └── shipped-links.test.ts
```

Here `tarball.test.ts` checks the files `npm pack` writes, and `shipped-links.test.ts` the links the shipped pages hold.

- **It needs a place of its own** because both other places refuse it. Under a kind's folder it reaches no runner (`specification-test-uses-its-runner`). Beside a module it has no module to name (`test-in-its-tests-folder`).
- **Its tests sit one level down**, in a folder named for what they cover. Straight in the suite folder, nothing would say what a file covers (`specs-at-declared-depth`).
- **One test makes a suite.** A first-level folder with none, such as a `support/` of helpers, is refused module by module: a helper goes to a `__setup__/`, a runner to its kind, a fixture to `specs/__fixtures__/`.
- **Its files are `.test.ts`**, because they are read without assembling anything. The `unit` project collects them.
- **`surface/` is the one shared name**: what a package publishes. Every other suite is named for what it covers.

What a user does with the package, such as loading a subpath or running its command, is no suite. It is a [CLI spec on the installed tarball](../guides/cli-specs.md#a-package-specified-from-its-artefact). The rules a repository ships are [lint specs](../guides/lint-specs.md).

## What review decides

### One folder per test, or sibling files

A test that owns its files (`__fixtures__/`, `__expected__/`, `__seeds__/`) gets its own folder. Tests that own none, or read the shared pool, group as sibling files inside a named folder. Both shapes are legal, and a folder with one test is fine. The checker holds only the placement (`folder-follows-assets`).

### When a partial check is legitimate

Compare the whole result. Give each case its own small project as its Given, then compare the full output with `toMatch`, plus `exitCode`. One large project with a full snapshot is a useful net for the whole surface: it changes often, and that is its job.

A probe with `.grep()` or `toContain` is a scalpel. It is right in five cases:

- it asserts that something is **absent**;
- the output was **cut at an arbitrary moment**, by `waitFor` or in a long-running process;
- it reads **a container's logs**;
- it checks **rule ids** in the output of a linter, without depending on that linter's format;
- it reads **output a third party formats**.

A machine cannot tell these from a lazy probe, so review does (`output-asserted-as-a-golden`). It does catch a result read and never compared whole, and a lone status check (`no-status-only-test`).

## A testing tool's own sample apps

This section matters only to a repository that tests a testing tool. Such a tool runs its own tests against small sample apps kept under `specs/__fixtures__/`. They are **specimens**, not the product. A route a specimen answers is no subject of the project, so `one-subject-per-spec` and `spec-in-subject-folder` leave its spec alone.

A spec drives a specimen in either case:

- **Its runner names the shared fixtures.** The runner is the specification module, the one it builds on, or the spec itself when it builds one inline. It names a file inside a specimen's folder (the app, the binary, a script a command runs), or that folder as the root a `server: { command }` runs from. A root alone does not count, since services also read their files there.
- **It is an integration spec** that imports the module of the shared fixtures its chains call.

Where those specs are filed is the tool's own choice. This package's is in [Test](https://github.com/jterrazz/package-test/blob/main/docs/guides/test.md#a-specimens-capability-folder).
