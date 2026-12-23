# The manual

Everything about testing with `@jterrazz/test`, ordered by what you came to do. If you are new here, read [Getting started](start/getting-started.md), then the guide for the kind of test you are writing.

## Start

| Page                                          | You get                                                |
| --------------------------------------------- | ------------------------------------------------------ |
| [Getting started](start/getting-started.md)   | A first test that passes, and which kind to write next |
| [Set up a project](start/set-up-a-project.md) | The install, the config, and the conventions turned on |

## Understand

| Page                                             | You learn                                                  |
| ------------------------------------------------ | ---------------------------------------------------------- |
| [How a test reads](concepts/how-a-test-reads.md) | The one shape every test has                               |
| [Conventions](concepts/conventions.md)           | Which test earns its place, what files are called, and why |
| [Architecture](concepts/architecture.md)         | How this package is built                                  |

## Write a test

One guide per kind of thing you test:

| Guide                                              | You test                                     |
| -------------------------------------------------- | -------------------------------------------- |
| [Module tests](guides/module-tests.md)             | One source file, with nothing started        |
| [Integration specs](guides/integration-specs.md)   | A function on a real database or cache       |
| [Component specs](guides/component-specs.md)       | A React component, in a real browser         |
| [Website specs](guides/website-specs.md)           | A page, as a visitor meets it                |
| [Mobile specs](guides/mobile-specs.md)             | A native app, on an iOS simulator            |
| [API specs](guides/api-specs.md)                   | An HTTP API, in the test's own process       |
| [Deployed API specs](guides/deployed-api-specs.md) | An HTTP API that already runs somewhere      |
| [Job specs](guides/job-specs.md)                   | A background job, by its name                |
| [CLI specs](guides/cli-specs.md)                   | A command-line program                       |
| [CLI sandbox](guides/cli-sandbox.md)               | A program that needs more prepared around it |
| [Spec documents](guides/spec-documents.md)         | A terminal session, written as YAML          |
| [Lint specs](guides/lint-specs.md)                 | The lint rules you publish                   |

Later, [Upgrade](guides/upgrade.md) takes you to a new major version.

## Look something up

| Page                                              | It lists                                             |
| ------------------------------------------------- | ---------------------------------------------------- |
| [Assertions](reference/assertions.md)             | Every result, and what it can be compared with       |
| [Tokens](reference/tokens.md)                     | `{{uuid}}` and the others, and update mode           |
| [Stubs](reference/stubs.md)                       | What the network replies                             |
| [Services](reference/services.md)                 | Databases, caches and programs a test starts         |
| [Time and doubles](reference/time-and-doubles.md) | `clock` and `mockOf()`                               |
| [The visitor](reference/visitor.md)               | Every action on a screen, and how to name an element |
| [Linting](reference/linting.md)                   | Every rule, and how to set one aside                 |
| [Glossary](reference/glossary.md)                 | The words of this manual                             |

### In more depth

| Page                                                        | It lists                                              |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| [Vitest projects](reference/vitest-projects.md)             | Every project option, and where a run writes          |
| [Spec tree](reference/spec-tree.md)                         | Every name and folder under `specs/`                  |
| [HTTP files](reference/http-files.md)                       | The format of a request and of a response             |
| [Route coverage](reference/route-coverage.md)               | How unreached routes are counted                      |
| [CLI runs](reference/cli-runs.md)                           | How a program is started, stopped and read            |
| [The component project](reference/component-project.md)     | Options, and what is taken from your Vite config      |
| [Website runs](reference/website-runs.md)                   | Every member of a page's result, and the stub backend |
| [Mobile runs](reference/mobile-runs.md)                     | Sessions, the simulator and the Appium server         |
| [Rendered views](reference/rendered-views.md)               | Two formats for what a view looks like                |
| [The conventions checker](reference/conventions-checker.md) | What it reads, and how findings are counted           |

## Change this package

| Page                                        | You learn                                               |
| ------------------------------------------- | ------------------------------------------------------- |
| [Develop](guides/develop.md)                | The loop, and what a change owes                        |
| [Test](guides/test.md)                      | What each project needs, and where a new test goes      |
| [Hunt a flake](guides/hunt-a-flake.md)      | What to do when a test fails once                       |
| [Release](guides/release.md)                | How a version is published, and what is in it           |
| [Source map](reference/source-map.md)       | What each source folder holds                           |
| [The test suite](reference/test-suite.md)   | Specimens, mutation, coverage and shards                |
| [Rules to come](reference/rules-to-come.md) | Conventions that no program checks yet                  |
| [Decisions](decisions/)                     | Each choice, with its reasons, in the order it was made |

[Test](guides/test.md) and the decisions are not in the npm package. Read them at <https://github.com/jterrazz/package-test/tree/main/docs>.

The API itself is documented by its types: start at `dist/index.d.ts`.
