# Glossary

The words this manual uses, with one meaning each.

## Kinds of tests

| Word          | Means                                                                                                                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| kind          | A sort of test: module, integration, component, website, mobile, api, job, cli, lint                                                                                                                              |
| specification | The code behind one kind: how it starts (`specification.api()`), what a test can do, and what it gets back. It is not the `kind` of a repository in `studio.config.ts`: a `library` can hold `cli` specifications |
| module, unit  | The kind that tests one module is **module**. Its vitest project is named `unit` (`--project unit`)                                                                                                               |
| door          | A place a test may sit: beside its module in `__tests__/`, under `specs/<kind>/`, or in a repository suite                                                                                                        |

## The parts of a test

| Word         | Means                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| runner       | What a constructor returns, such as `api`. Every test of the suite starts from it                                                                   |
| handle       | What a service returns, such as `postgres()`. It has a `connectionString` once started                                                              |
| chain        | One test's sentence: setups such as `.seed()`, then one action such as `.get()`, which gives a result                                               |
| oracle       | What a result is compared with: the value inside `toMatch(...)`                                                                                     |
| golden       | An oracle kept in a file, compared whole, and rewritten by `TEST_UPDATE=1`                                                                          |
| view golden  | A rendered view written as text, with positions and paint ([Rendered views](rendered-views.md))                                                     |
| pixel golden | A picture compared exactly, kept only for what no text can say ([Rendered views](rendered-views.md#pixel-goldens))                                  |
| ground       | The files a test stands on: `__seeds__/`, `__requests__/`, `__fixtures__/`, `__expected__/`                                                         |
| unreachable  | What a request to a deployed API reads when nothing answered: `unreachable: <reason>` ([API specs](../guides/api-specs.md#unreachable-is-a-result)) |

## Around the tests

| Word     | Means                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| seam     | Where the framework meets a tool it loads on demand: a database driver, a browser. You install only those you use    |
| ratchet  | A count of accepted findings, in `.studio/baseline.json`. A run fails when it rises, and it is lowered when it falls |
| specimen | A small sample app that a testing tool keeps to test itself                                                          |

The examples use made-up products: `shoply`, a shop CLI; a news app with an events feed; and hosts under `.test` and `.example`, which never resolve on the internet.
