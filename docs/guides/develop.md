# Develop

Change this package and prove the change. To use the package in your own project, read [Set up a project](../start/set-up-a-project.md).

```bash
make install                        # once
make build                          # first: lint and tests load the build
npx vitest --run --project unit     # on every save
make check                          # before a push
```

## The loop

| Target         | What it does                                                          |
| -------------- | --------------------------------------------------------------------- |
| `make install` | Installs the dependencies, again only when the lockfile changes       |
| `make build`   | Builds the package; an unchanged tree comes back from the build cache |
| `make lint`    | Types, lint, format, unused code, then this package's own checkers    |
| `make fix`     | Builds, then applies every fix, the formatter last                    |
| `make test`    | Every test                                                            |
| `make check`   | The whole verdict: build, lint, test, then mutation                   |

Every target installs first. CI runs build, lint, test and mutation in that order ([What CI runs](../reference/test-suite.md#what-ci-runs)).

**A green result is kept.** Under `.artifacts/proven/`, each stage remembers the exact content it passed on, and answers at once when nothing changed ([how](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#a-tree-proven-green)).

Some commands are for one moment:

| Command             | When                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm run docs`      | You changed a rule or an option: it rewrites the generated tables                                      |
| `make test-changed` | You want only the tests your change reaches. It is never a verdict                                     |
| `make test-mobile`  | You changed the mobile kind, and have a simulator ([Test](test.md#what-each-project-needs))            |
| `make check-links`  | You want every link checked, remote ones too. It needs the network and [lychee](https://lychee.cli.rs) |
| `make test-merge`   | You [split a run](../reference/test-suite.md#split-a-run) and want one verdict                         |
| `make rehearse`     | Before a [release](release.md). It needs Docker and the network                                        |

`make test-changed` and any other partial run leave [route coverage](api-specs.md#when-a-run-is-not-judged) unjudged.

### Mutation

`make mutation` changes the code in small ways and checks that a test notices, with [Stryker](https://stryker-mutator.io). It fails on any change that a test runs and none detects ([its verdict](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#every-mutant-a-test-runs-is-detected)).

- **Time:** two to four minutes for a day's changes. The first run in a new clone takes 75 minutes, once ([measured](https://github.com/jterrazz/package-typescript/blob/main/docs/decisions/020-mutation-measures-the-whole-suite-over-a-change.md#consequences)).
- **Scope:** `src/`, and the shipped `lint/` code that has a module test. `lint/self/` is left out: its checks run over this repository, which they keep clean, so a loosened one would survive.
- **Files:** it works on a copy, in `.artifacts/stryker/`, never on your checkout.
- **A result that looks wrong:** an earlier result is kept until the source it judges changes, even when you removed the test behind it. Delete `.artifacts/stryker/incremental.json` and `.artifacts/stryker/suite-incremental.json`. To ignore earlier proofs, run `make mutation MUTATION_ARGS=--cold`.

## The build comes first

This package lints itself with its own plugin, loaded from `dist/oxlint.js`, and with its own presets, loaded from `dist/config.js` and `.artifacts/dev/`. So a lint on an old build judges with the old rules. The sources cannot be loaded instead: they import each other as `.js`, and Node does not look for the `.ts` file behind that name. On a clone with no build at all, every command is refused and names `npm run build`.

`npm run build` is `typescript build`. It builds what `package.json` publishes, and each `*.global-setup.ts` under its own name, since vitest loads those by path. The programs only this repository runs go to `.artifacts/dev/` and never ship: each `*.cli.ts` (`schema`, `route-split`, `self`), and `preset` and `plugin` from `lint/self/`.

**Checking examples.** The documentation test installs the built tarball in a temporary project and compiles the examples against its public exports. It checks the imported declarations too.

**Installing from Git.** The npm `prepare` script builds the shipped entries from source. Pin the full commit when testing a rule before its npm release. A package from the registry already contains its build.

**The first build has no preset to read.** `studio.config.ts` lists `test()` and `self()` through `ownPresets`, which lets a new clone build before they exist ([how](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/configuration.md#a-repository-held-to-its-own-presets)).

### This repository's own settings

`studio.config.ts` lists `docs()` from [`@jterrazz/documentation`](https://github.com/jterrazz/package-documentation), which judges these pages. It lists `test()`, as your project would, then `self()`. That last one is `lint/self/preset.ts`, and holds what only this repository checks:

- its layers, in `lint/self/checks/architecture.ts` and `lint/self/checks/layers.ts`: they enforce [the architecture](../concepts/architecture.md);
- its own lint plugin, and one rule on names ([its rules](test.md#the-packages-own-rules)).

This framework runs test engines as part of its product. Each direct import belongs to one source file under `test.production.imports`. Give the exact module specifier, including its subpath, and a reason. The [import rule](../reference/linting.md#no-test-code-in-production) checks the other files independently.

To migrate from `test.production.allow`, remove the package-wide list and run the lint check. Review each reported use. Move test code into tests and declare only the imports the product actually runs.

```ts
test: {
    production: {
        imports: {
            'src/gate.ts': { playwright: 'captures the product page' },
        },
    },
},
```

## Which file a change opens

| Changing...                                         | Opens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A specification's chain, setups or terminal actions | `src/specifications/<specification>/<specification>.composition.ts` and the `*.capability.ts` or `*.action.ts` it composes, in the specification's concept folders, or in the notion it sets up (`src/stubs/`, `src/services/`, `src/disk/`, `src/clock/`) and `src/chain/context/` for a setup every specification shares                                                                                                                                                                                                                                                                                                                                                  |
| What a result exposes                               | `src/expectations/` for an accessor, or the `*.result.ts` in the specification's concept folder; accessors stay READ-ONLY                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| A matcher, or update-mode behaviour                 | `src/expectations/goldens/` and `src/expectations/in-place/`; `src/vitest/` only for the hook that wires them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| An external dependency's adapter                    | the ONE slice that owns the library: a notion (`src/services/<db>/`, `src/stubs/delivery/` ...) or a specification's concept folder (`src/specifications/website/browser/` ...), and no other                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A `{{token}}` or the structural comparison          | `src/expectations/tokens/`, the list of kinds in `lint/kit/project/tokens.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A verb, a target, a landmark, or how one matches    | `src/visitor/`: `verbs.ts` (`VisitorVerbs`, the verbs every surface shares), `targets/` (the `Target` type in `target.ts`, `roles.ts` and `landmarks.ts` (`within()` and the scope walk with it), each with the private factory it builds targets from, `modifiers.ts`, how a target is spelled in `as-written.ts`), `matching/` (the `target-matches-one-element` refusal in `ambiguous.ts`, what it lists of each candidate in `candidates.ts`, the tag-to-landmark table in `landmark-of-tag.ts`), `matrix.ts` (which verb and target each surface offers)                                                                                                               |
| A runner-config default, or a project helper        | `src/vitest/preset.ts`, `src/vitest/project.ts` and `src/vitest/unit.project.ts`, or the specification's own `<specification>.project.ts` for its project, published by `src/index.vitest.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| The `<case>.spec.yaml` grammar                      | `lint/kit/project/spec-document.ts`, read by BOTH the runner and the checker                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| How a cli document runs                             | `src/specifications/cli/documents/literate.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| A mechanized rule                                   | its row in `lint/consumer/catalogue/manifest.json` (`lint/self/catalogue/manifest.ts` for a self rule), its audience stated, **and** its implementation by channel: a static rule at `lint/consumer/rules/<family>/<name>.ts`, wired in `lint/consumer/rules/plugin.ts`; a checker pass at `lint/consumer/checks/<name>.ts`, listed in the registry `lint/consumer/checks/checker.ts`, which `lint/index.checker.ts` hands the kit; an option on an upstream rule in `lint/consumer/rulebook/`; a self rule or pass under `lint/self/rules/<family>/` or `lint/self/checks/`, listed in the `plugin.ts` or `checker.ts` beside them, which `lint/self/self.cli.ts` composes |
| A principle, or a criterion no machine can settle   | [Conventions](../concepts/conventions.md), the constitution                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## What a change owes

Four things land in the same commit as the change:

- **A guard.** When you find a kind of mistake, add what stops it next time: a lint rule, a meta-test or a run-time error. If none is possible, the change says so.
- **The generated tables.** `npm run docs` rewrites them all, and `schema/spec.schema.json`. They are the five blocks of [Test](test.md), the catalogue of [Linting](../reference/linting.md), and the table of [Getting started](../start/getting-started.md). A test fails when you edit one by hand.
- **The page it made false.** A page that describes the old behaviour ships with the package. [The map](../README.md) lists them all.
- **The skill and the README**, when what users import changed. `skills/studio-test/SKILL.md` is written by hand, and a test fails when it names something that does not exist.

## The oxlint plugin interface is not stable

Oxlint calls its JavaScript plugins alpha, so expect to check this plugin again at each major version of oxlint. `specs/lint/` runs the real program and will tell you first. Three choices limit the damage:

- **A rule reads little.** It relies on a node's `type` and position, and reads every other field with care. That view is `lint/kit/project/rule.ts`.
- **A rule is built once per run** (oxlint's `createOnce`). Its `before` hook resets what it keeps for a file, and returns `false` for a file it does not judge. `lint/self/corpus/__tests__/rule-state.test.ts` holds each rule to that.
- **What every rule asks of a file is answered once**, in `lint/kit/project/linted-file.ts`: its role, whether it ships, its `specs/` folder.

## Write the manual

- **Each fact has one page**, and the others link to it.
- **The guides share one outline**, so a reader who knows one knows where to look in the next.
- **A rule's sentence is in the code**, `lint/consumer/catalogue/manifest.json`, and generated into [Linting](../reference/linting.md).
- **Every example compiles.** A test checks the types of each block that imports only this package. A block that starts at `test(...)` is an excerpt from inside a `describe`.

## Pitfalls

- **Linting before building.** You judge with the previous build's rules.
- **An editor that still shows old findings.** Its oxlint server loaded the plugin once. Restart the server; the command line is right.
- **An older `better-sqlite3`.** This repository uses a version whose binary comes ready made. An older one must be compiled after each `npm ci` ([What to install](../start/set-up-a-project.md#what-to-install)).

## Next

- [Test](test.md): what each project needs, and where a new test goes.
- [Release](release.md): publish what you merged.
- [Architecture](../concepts/architecture.md): how the source is cut, and why.
