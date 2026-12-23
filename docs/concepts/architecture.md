# Architecture

How the package is built, for someone about to change it. You will learn the four steps every kind of test shares, where each piece of code lives, and how a convention gets enforced. [How a test reads](how-a-test-reads.md) shows the same thing from the outside.

## The runner model

Every kind of test is the same four steps:

```text
constructor  specification.api({...})
     │       once per suite
     ▼
  handle     { api, cleanup, docker }
     │       once per test
     ▼
  chain      setups, then one action
     │
     ▼
  result     expect(result...).toMatch()
```

Nothing else is public. There is no way around the chain, because a test that can do anything proves nothing in particular.

Seven constructors exist, and the list is closed (`src/specifications/specification.ts`):

| Constructor                   | Hands back                  | What it tests                                  |
| ----------------------------- | --------------------------- | ---------------------------------------------- |
| `specification.api()`         | `{ api, cleanup, docker }`  | An HTTP API, in this process or at a `url`     |
| `specification.job()`         | `{ job, cleanup }`          | A background task, triggered by name           |
| `specification.cli()`         | `{ cli, cleanup, docker }`  | A command, in a fresh temp folder              |
| `specification.integration()` | `{ integration, cleanup }`  | A module with real services, or against a file |
| `specification.website()`     | `{ website, cleanup, url }` | A page, fetched or driven in Chromium          |
| `specification.mobile()`      | `{ mobile, cleanup, udid }` | A native screen on an iOS simulator            |
| `specification.lint()`        | `{ lint, cleanup }`         | The rules a project ships, over sample files   |

Only `api` and `cli` hand back `docker`, because it reads a container the subject itself started. The others are not specified by the containers they start, or start none. An API met at a `url` starts nothing either, so its handle is `{ api, cleanup }`, and its chain offers only what a request over the network can do ([ADR-022](../decisions/022-a-deployed-api-is-an-api-spec-with-a-url.md)).

**A component has no constructor**, because rendering one starts nothing. `component` is a chain you import directly. What every render shares, such as the providers and the viewport, belongs to the vitest project.

**A runner is built once per suite**, in a `*.specification.ts` file. That is what makes a database affordable: one Postgres per suite, not one per test. It is also why `afterAll(cleanup)` belongs in that file and nowhere else.

### The seam under the chain

A chain is a list, not a program. `<specification>.composition.ts` names the setups (each a `*.capability.ts`), the actions (each a `*.action.ts`), and the adapter each one goes through. `defineSpecification` opens the chain, and every action runs through one pipeline, `src/chain/perform.ts`.

The chain reaches infrastructure through **ports**, the `*.port.ts` files. It knows that a database exists, never that it is Postgres. The ports are `database`, `service`, `container` and `isolation` under `src/services/`, `fixture` and `link` under `src/disk/`, and `server`, `cli`, `browser` and `device` in the specification that owns them.

Each adapter loads its library on first use. So a project that tests no page never installs a browser. When a library is missing, `src/services/peer.ts` builds the message for a service, and the adapter builds it for a specification.

A setup is defined once, whatever the kind of test. A second copy of "seed a table" is how two kinds drift apart, so a specification only names the setup and the adapter.

## The source trees

The root of `src/` reads like the sentence of a test. A test opens a **specification** on its subject. It sets up what surrounds it: **stubs**, **services**, the **disk**, the **clock**, **mocks**. A **visitor** acts, and **expectations** judge.

```text
        entries (src/index*.ts)
                 │
          specifications
           │           │
         vitest        │
           │           ▼
 visitor · expectations · stubs
 services · disk · clock · mocks
                 │
               chain
                 │
             lint/kit
```

An arrow is an allowed import, and imports go down only. Three things follow:

- **`chain/` knows no kind of test.** It is the machinery that composes them all.
- **A specification never imports another.** It is entered through its face, the file that lists the names it publishes.
- **Each library has one owner.** Only the website specification imports `playwright`, only `stubs/delivery/` imports `msw`.

`lint/` sits beside `src/` and holds the rules the package ships. `src/` imports `lint/kit/` and nothing else of it, so the linter and the runner share one parser: a file the lint accepts is a file the runner runs. The shipped part of `lint/` never reads `src/`.

The map is declared in `lint/self/checks/layers.ts`, and `typescript check` holds every import to it. [The source map](../reference/source-map.md) says what each tree holds and why each exception exists.

## The eight enforcement channels

A convention is only as good as what enforces it. Each rule names exactly one channel, and most of them are programs:

| Channel   | What refuses the mistake                                                                          |
| --------- | ------------------------------------------------------------------------------------------------- |
| static    | A `jterrazz/*` oxlint rule, one file each under `lint/consumer/rules/<family>/`                   |
| upstream  | An option the `test()` preset sets on a rule oxlint already has                                   |
| toolchain | An import or naming rule handed to `@jterrazz/typescript`                                         |
| checker   | A pass that reads what one file cannot show: tokens, documents, a runner and its tests            |
| runtime   | The framework, as the test runs, where a static reading cannot decide                             |
| type      | The compiler, proven by a sample module compiled against the installed types                      |
| meta      | This repository's own tests about its catalogue ([Test](../guides/test.md#the-meta-test-channel)) |
| process   | Review, for a judgement no program can make                                                       |

Toolchain findings print as `architecture/<rule>` and `names/<rule>`.

A rule's sentence, channel and audience are fields of its row in `lint/consumer/catalogue/manifest.json`. The catalogue in [Linting](../reference/linting.md) is generated from it. A rule of audience `self` holds only this repository, has its row in `lint/self/catalogue/manifest.ts`, and is listed in [Test](../guides/test.md#the-packages-own-rules).

## What the tree publishes

There are seven entries and no more:

| Import                    | For                                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `@jterrazz/test`          | Writing a test: constructors, targets, `match`, `clock`, `mockOf()`, `packed()`, `ruleTester()` |
| `@jterrazz/test/services` | The services a specification starts                                                             |
| `@jterrazz/test/stubs`    | What the network replies                                                                        |
| `@jterrazz/test/vitest`   | The project helpers and `vitestConfig`                                                          |
| `@jterrazz/test/config`   | The `test()` preset a `studio.config.ts` lists                                                  |
| `@jterrazz/test/oxlint`   | The lint plugin                                                                                 |
| `@jterrazz/test/schema`   | An editor validating a `<case>.spec.yaml`                                                       |

An import of anything else is refused by the rule `no-unpublished-subpath`, which reads the manifest's own `exports`.

**The first three have two builds.** A component test runs in a real browser, where Node's modules cannot load. So each carries a `browser` condition that resolves to `dist/browser/`. The names and types are the same. A name that only works under Node throws where it is called, and says so.

[The source map](../reference/source-map.md#how-dist-is-built) says how each file of `dist/` is made.

## Pitfalls

- **Importing a new library from `chain/`.** It belongs to the one tree that needs it. Only a library every layer shares sits lower, in the folder the layer map grants it: vitest's hooks in `src/chain/paths/`, the `yaml` library in `lint/kit/project/`.
- **Adding an eighth constructor.** The rules, the linter and this manual are shaped around seven. A new subject earns a [decision](../decisions/) first, as `integration` did in [ADR-004](../decisions/004-a-module-against-real-services-or-a-golden-is-the-integration-specification.md) and `lint` in [ADR-015](../decisions/015-a-rule-a-project-ships-is-the-lint-specification.md).
- **Writing a rule's sentence in a page.** It belongs in the manifest, beside the code. A second copy would drift.

## Next

- [Develop](../guides/develop.md): the loop, and what each kind of change owes.
- [The source map](../reference/source-map.md): what every folder holds and may import.
- [Test](../guides/test.md): how this package proves itself.
