# Conventions

A test is easy to find, easy to trust and hard to fool when every repository writes it the same way. This page gives the principles behind that, and what they ask of a test.

Most conventions are rules a machine checks, listed in [Linting](../reference/linting.md). They bind every test file of a project that lists the `test()` preset, even a plain unit test that imports nothing of this package.

## One test, seen whole

```text
specs/api/                  the kind
├── api.specification.ts    the runner
└── users/list/             the subject
    ├── pagination.spec.ts  the question
    ├── __seeds__/          what it
    │   └── two-users.sql     stands on
    └── __expected__/       what it
        └── page-two.http     compares
```

Someone who knows that `GET /users` changed opens one folder and finds every test about it. That is what the rules below protect.

## The rules in short

A finding names the rule when you break one.

- **A test sits where its subject is.** A module's test goes in `__tests__/`, in the module's own folder. A test of the assembled product goes in `specs/<kind>/<subject>/<aspect>.spec.ts`. The runner sits at the root of `specs/<kind>/`.
- **One file, one subject, one `describe`.** The folder names the subject, the file names the question.
- **Given, then Then.** Each test carries a `// Given -` line and a `// Then -` line. A `// When -` line is optional and sits between the two. A setup check may guard the action. Put the checks that prove the outcome after `// Then -`. The chain has exactly one action. If you pass a local function by name, put the markers in that function. An inline table may carry the setup for its inline callback.
- **What a test stands on sits in a marked folder**: `__seeds__/` for SQL, `__requests__/` for what is sent, `__fixtures__/` for files the program reads, `__expected__/` for what is compared, `__setup__/` for helper code. The list is closed.
- **Write a value in the test until two tests need it.** Then it moves to a file. Long values also move: past 30 lines for a request, 150 for an expectation. A seed is always a `.sql` file.
- **A shared file sits in the lowest folder its readers share.** Its place then tells you who depends on it.
- **A path is written with `file()` or `directory()`, in the test itself.** It is read from the file that calls it, so a helper would resolve it elsewhere.

[The spec tree](../reference/spec-tree.md) has the full detail of every one of these.

## Which test earns its place

A test earns its place by proving something a user relies on, in real conditions. A test that repeats the implementation, or stays green when the behaviour breaks, is deleted. It is not kept for the count.

**End to end is the default.** A behaviour is tested through the surface the user meets, with the real engines: the app, a real database, a real Chromium, the built command. A module test is the exception, kept in two cases:

| Keep a module test when                                                                      | Because                                                                  |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| The module is a pure algorithm: a parser, a matcher, a ranking                               | An edge case costs one line there, and a whole chain through the surface |
| No honest end-to-end path provokes the failure: a race, a broken invariant, a refused engine | Faking the engine from the surface would prove the fake                  |

So every test file gets one verdict:

| Verdict     | When                                                                        | What you do                                               |
| ----------- | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| keep-module | One of the two cases above holds                                            | Leave it in `__tests__/`                                  |
| promote     | It proves something a user relies on, at the wrong level                    | Write it through the surface, then delete the module test |
| delete      | It repeats the code or another test, tests a private helper, or cannot fail | Delete it                                                 |
| strengthen  | It earns its place, but checks a fragment                                   | Compare the whole outcome                                 |

For a retained unit test, name the algorithm and the boundary case, or the failure that the public path cannot provoke. Put the reason beside the case or group related exceptions in the project’s test guide. A list of file names alone does not explain the choice.

For a journey, start at the entry the user controls and finish with the result they rely on. For example, save a draft, reopen it and read the saved title. Observing a save call, an HTTP status and a defined response would still pass if the wrong draft was saved. For a refusal, compare the reason and any state that must stay unchanged.

Keep the expected value independent. Compare a reopened post with the title you typed or with a known earlier version. A comparison like `expect(post.title).toBe(post.title)` survives every wrong title. The linter can catch a repeated name or property path. A reviewer still needs to check where the expected value came from.

### A published package is tested from its tarball

A file missing from `files`, or an import the manifest does not declare, passes every test that reads your checkout and fails every user. So what a package publishes is tested from what `npm pack` writes, installed the way a user installs it: every subpath of `exports` under each condition, the declarations, every command. `.link('<name>', packed())` does it ([CLI specs](../guides/cli-specs.md#a-package-specified-from-its-artefact)).

The install holds what the package's `dependencies` and required peers reach. A package the user would install is linked by name. The checkout's own `node_modules` never fills a gap.

### A suite is measured by the bugs it catches

Full line coverage proves only that the lines ran. A **mutant** is a small bug planted on purpose; one that no test catches names the assertion that is missing or too weak. A tool such as [Stryker](https://stryker-mutator.io) plants them.

No rule decides the verdict, because no rule can know every path your tests drive. The machine takes what it can: rules on weak assertions (`result-compared-whole`, `no-status-only-test`, `no-existence-only-assertion`, `no-probe-cluster`, `no-double-only-assertion`, `no-sampled-value-in-expectation`), and the surviving mutant.

## One way to write a test

A reader who moves from a unit test to an API spec should meet the same shape. That is why the rules also judge plain unit tests: judging only the framework's own tests would leave most files unguarded.

The basic hygiene is oxlint's own `vitest` plugin, which the toolchain turns on: no committed `.only` or `.skip`, an assertion in every test, no two titles alike, a lowercase title. This package adds only [what that plugin has no rule for](../reference/linting.md#what-oxlints-own-vitest-plugin-owns).

## One file, one subject

A spec file answers one question about one subject, and its path says both. In `specs/api/`, the file `events/list/pagination.spec.ts` is the pagination of `GET /events`.

The subject's folder is derived, never chosen, so two repositories never argue about it. `GET /events` is `events/list/`, `POST /events` is `events/create/`, and the command `spawn shop` is `spawn/`. `typescript fix` moves and splits files that say otherwise ([every derivation](../reference/spec-tree.md#the-subject-and-its-standard-name)).

The file name is the question: `pagination`, `auth`, `not-found`. A name such as `misc`, `basic` or `edge-cases` is refused, since it only says that the test fitted nowhere else.

A module test has no question in its name. Its `describe` names the export it is about: `describe('rank', ...)` in `__tests__/ranking.test.ts`.

### What a file shares

A setting every chain of a file repeats is stated once, on a view of the runner:

```typescript
const events = api.with({ clock: '2026-03-04T09:30:00Z' });
```

Every chain of `events` starts with it, and its own setups are merged over it. The rule `no-repeated-chain-setting` refuses the repetition, and `typescript fix` declares the view.

A seed and a stub stay on their chain, because they are the Given of one test. So does an expectation only one test reads (`expected-constant-shared`). An expectation is never imported from another test module (`no-imported-expectation`), or a reader would no longer see what the test claims. The product's own data is different: a spec may compare with the version in `package.json`.

## The naming recap

One rule sorts every folder of a spec tree: **a folder that starts with `_` is never a subject, and a subject never starts with `_`**. A route may be called `/requests` or `/seeds`, and only the underscores keep its folder apart from the special ones.

Each verb that reads the disk has its folder:

| You write      | It reads from                        |
| -------------- | ------------------------------------ |
| `.seed()`      | `__seeds__/`                         |
| `.request()`   | `__requests__/`                      |
| `.fixture()`   | `__fixtures__/`                      |
| `toMatch()`    | `__expected__/`                      |
| `.intercept()` | stubs declared in `__setup__/stubs/` |

Start local. The day a second test copies a file, `no-duplicate-ground` moves it up to the folder they share. The day only one reader is left, `ground-shared-or-inline` moves it back down, or into the test. A replacement for one of your ports is named after that port: `__setup__/<port>.adapter.ts`.

[The spec tree](../reference/spec-tree.md#the-naming-table) lists the name and place of every file.

## The third door: a repository suite

Some tests are about the repository itself: the files its tarball holds, or whether the links in its pages resolve. They have no module to sit beside, and no runner to call.

They go in a folder of `specs/` that is not a kind's name, one level down: `specs/<suite>/<domain>/<aspect>.test.ts`. A package's published surface is always the suite named `surface`. Before using this door, ask whether one module could hold the test: if one could, the test belongs there ([the details](../reference/spec-tree.md#a-repository-suite)).

## A message teaches

A finding is the only page of the catalogue most people ever see. So it carries everything needed to act: **what was found**, **why** the convention holds, **the fix for this case**, and **where to read** more. A message that only names the fault sends its reader off to look for the rest.

The four parts are the same for a lint rule, a checker pass and an error at run time ([What a finding says](../reference/linting.md#what-a-finding-says)). An error only the framework can cause says so, and says that the bug is not yours to fix.

## What stays human, and why

No machine can decide these. Each is listed with the reason, and with the part a machine takes anyway. [How to judge the first two](../reference/spec-tree.md#what-review-decides) has its own section.

| Convention                                                                                                                                                               | Why no channel decides it                                                                                 | What the machine takes                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `folder-follows-assets` grouping: own domain vs sibling aspects                                                                                                          | what the assets will become is a reading of the domain                                                    | `ground-beside-its-only-reader` flags the one-owner half                                                                                                                  |
| `output-asserted-as-a-golden` the legitimacy of a probe                                                                                                                  | absence, cut output and a third-party format are meanings, not shapes                                     | `result-compared-whole` / `no-status-only-test` / `no-probe-cluster` draw the cluster boundary                                                                            |
| `negative-golden-frozen` residue routed through a helper                                                                                                                 | inter-procedural analysis is out of an oxlint JS plugin's reach                                           | `negative-golden-frozen`'s bounded heuristic                                                                                                                              |
| the truth of a Given/Then sentence, or of a title                                                                                                                        | a sentence can be well-formed and false                                                                   | `given-and-then-markers-present`, `when-between-given-and-then`, `marker-on-one-line` and `vitest/valid-title` hold the shape                                             |
| whether an updated golden is RIGHT                                                                                                                                       | correctness is the diff, read at review                                                                   | `no-volatile-literal` holds the volatile literals, in a document and under `__expected__/` alike; the pinned-value half of ground waits for `no-unseeded-value-in-golden` |
| whether an allow-listed `vi.mock` has no seam                                                                                                                            | the claim is disputable, and recorded in the entry's `reason`                                             | `no-module-mock` holds the list, and an entry with no reason clears nothing                                                                                               |
| `exact` versus `within` when both disambiguate                                                                                                                           | taste between two user-facing forms                                                                       | `test-id-states-what-is-missing` forces a reason on the escape hatch; `target-matches-one-element` offers both                                                            |
| `expected-named-for-its-content`: an expected file is named for what it HOLDS, not for the parameters that produced it: `limit-one.http` becomes `single-quiz-page.http` | what a response holds is a reading of its body; a name built from the request is still a well-formed name | none                                                                                                                                                                      |
| one fixture per answer of the system                                                                                                                                     | a reading of what the chain proves                                                                        | `document-description-unique` holds unique descriptions                                                                                                                   |
| stub realism                                                                                                                                                             | only a recorded exchange could judge it                                                                   | none                                                                                                                                                                      |
| whether a module test earns its place: a pure algorithm, or a failure no end-to-end path provokes                                                                        | it is a reading of the product and of every path its specs drive                                          | the `expectations` rules hold the oracle; a surviving mutant names the weak test                                                                                          |
| the depth a repository declares                                                                                                                                          | reviewed once, when the tree is born                                                                      | `specs-at-declared-depth` thereafter                                                                                                                                      |

## Changing the conventions

- **A rule a machine can check** goes in the code: its row in `lint/consumer/catalogue/manifest.json`, beside its implementation. `npm run docs` then regenerates the catalogue. A hand edit of the catalogue is overwritten.
- **A principle, or a judgement no machine can make**, goes on this page.
- **A mistake seen once, with a clear criterion**, becomes a rule. One nobody has made yet waits in [the rules to come](../reference/rules-to-come.md).

The layers of a project's own source are not a convention of this package. A project states them in `studio.config.ts`, under `typescript.architecture`, and the toolchain checks its imports.

When this page and the generated catalogue disagree, the catalogue is right and the page is fixed.

## Next

- [Which kind of test](../start/getting-started.md#which-kind-of-test): the questions that pick a kind.
- [The spec tree](../reference/spec-tree.md): every name, place and derivation, to look up.
- [Linting](../reference/linting.md): how to deviate from a rule, and the full catalogue.
