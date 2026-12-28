# The conventions checker

What the checker reads, how it finds files, how it counts accepted findings, and how `test()` is put together. You need this page when a finding surprises you, or when you maintain the rules. [Linting](linting.md) covers daily use.

```bash
typescript check     # judges the whole project
typescript fix       # the conventions' fixes first, the formatter last
typescript baseline  # records what is left
```

It has no command of its own. The `test()` preset brings the checks, and `@jterrazz/typescript` runs them as its Test Conventions pass ([when it runs](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#the-test-conventions-pass)).

## What it checks

It prefers silence to a false alarm: a check that cannot decide says nothing. [The catalogue](linting.md#the-rule-catalogue) has the exact text of each rule.

**Inside a file:**

- `no-malformed-ref`: every token in `__expected__/` exists and is well written, in every text file. `{{iso8601#}}` is not.
- `http-first-line-follows-its-grammar`: a request file starts with `METHOD /path`, and an expected response with `HTTP/1.1 <status>`.
- `no-token-in-request`: a request holds no token, since nothing compares it.

**Across a folder:**

- `specification-folder-has-its-runner`, `specification-test-uses-its-runner`: a kind's folder holds its runner, and its tests use it.
- `file-suffix-matches-place`: `.spec.ts` under `specs/`, `.test.ts` elsewhere. `typescript fix` renames.
- `no-document-in-ground`: a YAML document is a test, and not a file a test stands on.
- `ground-beside-its-only-reader`: a file that one test reads sits beside it.
- `reserved-folder-in-closed-list`, `spec-code-in-setup-folder`, `setup-module-at-lowest-common-folder`, `adapter-named-for-its-port`: [the shape of a specs tree](spec-tree.md).
- `no-unused-ground`: a file no test names is dead, and so is a folder of files with no test at or below it. A path with a `${variable}` in a template counts for every file it can match. A path built another way counts for none.

**Between a test and its runner:**

- `docker-exec-bound-with-await-using`: a result that may hold containers is bound so they are removed.
- `database-named-only-when-several`: `database` is named only when several are declared. A record the checker cannot read, or a file with two such runners, is skipped. The framework checks it again as the test runs.

**On the comments that silence it:** `checker-suppression-states-a-reason` and `checker-suppression-names-a-pass`.

## What it prints

One line per finding, in the compiler's format, so editors understand it:

```text
specs/api/orders/create.spec.ts:7:5: error jterrazz-check(no-reach-into-sibling-ground): found: "../users/__fixtures__/x/" leaves specs/api/orders · why: … · fix: … · read: docs/reference/linting.md#no-reach-into-sibling-ground
specs/api/__requests__/x.http:3:1: error jterrazz-check(no-token-in-request): found: token {{uuid}} in a __requests__/ file · why: … · fix: … · read: docs/reference/linting.md#no-token-in-request
```

A finding about a whole file or folder is placed at `:1:1`. To test such output, use a [lint spec](../guides/lint-specs.md).

## Which files it reads

**What git does not ignore**, tracked or not. A new test is judged before `git add`, and an ignored folder never is. An ignored file neither satisfies a rule nor breaks one.

- **Outside any git repository**, it reads the disk.
- **`node_modules/`** is read on disk too, to know what an installed `@jterrazz/test` publishes.
- **`__fixtures__/`** is not judged. It is material for tests, sometimes wrong on purpose. The shared folders at the root of `specs/` are read only at their first level.
- **Braces that are not tokens**, such as `{{.Server.Version}}`, are ignored.

A run covers every `specs/` tree and every member. Members come from `workspaces` in the root `package.json`: `*` is one folder, and `**` is any depth, up to six.

**When the root does not list `test()`**, each member that lists it is judged on its own, its specs included. When the root lists it, the root's run judges every tree, so none is judged twice.

## What a member is checked for

A workspace root is a member like the others, for the tests that are its own. A `test` script that only calls the members (`--workspaces`, `pnpm -r`, `turbo run`) does not count.

| Rule                           | Finds                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| `no-simulated-dom-in-config`   | A test project that asks for a simulated DOM                                        |
| `no-redundant-test-dependency` | A dependency this package brings or replaces                                        |
| `no-snapshot-folder`           | A folder of expected files under another name                                       |
| `named-path-exists`            | A `file()` or `directory()` in a module test that names nothing                     |
| `pixel-golden-within-budget`   | Too many bytes of pictures; judged once, at the project's root, for all its members |

`no-redundant-test-dependency` tells two cases apart. For a dependency this package brings, remove your declaration, and nothing changes. For one it replaces, the message names what to write instead. `yaml` counts only in `devDependencies`, since in `dependencies` it belongs to your product.

**`@testing-library/react-native` is allowed where jest runs the member's tests.** That is the member's own jest: a dependency, a `jest` field, a `test` script. Or it is a `jest.config.*` elsewhere in the workspace, whose `roots` or `testMatch` reach into the member. The search goes up from the member to the workspace, so the answer is the same from both.

A project in another language is judged for its pictures too, once its root has a `package.json` and a `studio.config.ts` that lists `test()`.

## The ratchet in detail

`.studio/baseline.json` has one section per preset, and this package owns `test`. It holds a count for each rule, and the count is exact: higher or lower, it fails.

| Key                     | Counts                                      | Written by                                        |
| ----------------------- | ------------------------------------------- | ------------------------------------------------- |
| `jterrazz-check/<name>` | The checker's findings                      | `typescript baseline`; `typescript fix` lowers    |
| `pixel-goldens/bytes`   | The bytes of every picture                  | The same                                          |
| `routes/unreached`      | [Routes no test reached](route-coverage.md) | A test run with `TEST_UPDATE=1`, and nothing else |

**The findings of the oxlint plugin are elsewhere**, in `.studio/oxlint-suppressions.json`, with those of every other oxlint rule. So a `jterrazz/<rule>` key in this section is refused, and `typescript baseline` moves it.

**One run gives the verdict**: the one over the whole project. When a member is run again on its own, it prints its findings and `judged by .studio/baseline.json › test`.

**It fails on** a count above or below its entry, a rule with findings and no entry, or an entry at zero.

**When all is well, it prints one line:** `.studio/baseline.json › test: 106 held across 7 rules`, or `nothing held`. A count that `typescript fix` lowered is named above it. When it fails, it prints every finding first, then the reasons.

### What `typescript fix` does, in order

1. **The checker's own fixes**: files renamed or moved, values written in place, YAML documents put in [their format](../guides/spec-documents.md#the-schema-and-the-format).
2. **The plugin's fixes**, with the `jterrazz/*` rules alone, so that no other rule writes anything.
3. **The ratchet**, lowered where the count fell.
4. **The toolchain's own fixes**, then the formatter, which lays out what the others wrote ([why this order](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#a-presets-checks)).

A nested oxlint config is applied to its own folder, in a run of its own. A config that cannot be loaded stops the fix and is named. A YAML document out of its format is never counted, since a fix always settles it: a check simply fails.

## What the preset carries

`test()`, from `@jterrazz/test/config`, brings everything at once:

- the defaults of the `test` section, and the checker's section of the baseline;
- the oxlint plugin with every rule at `error` (`recommendedRules`, also exported alone);
- the rules on imports and names, which `@jterrazz/typescript` runs. They print as `architecture/<rule>` and `names/<rule>`, and their accepted findings are in its own section, `typescript`.

You list it, and nothing is detected for you ([how presets merge](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/configuration.md#presets)).

**It relaxes one rule.** `import/exports-last` is off in `*.specification.ts`, since such a file ends on `afterAll(cleanup)`. That exported `cleanup` is used only in its own file, and knip accepts it, because the toolchain's preset sets `ignoreExportsUsedInFile`.

**`@jterrazz/test/oxlint` is for the linter only.** Your code never imports it, so it is the one entry that `no-test-code-in-production` lets through. A CommonJS module may read `recommendedRules` from it with `require`.

**That entry also exports two readers**, for a tool that checks a build:

- `materialAt(path, directory?)` says what a file is: `'a test file'`, `'ground'`, `'the specs tree'`, `'a stub'`, or `undefined`.
- `testPackageOf(specifier)` says which test package an import belongs to: `vitest/config` belongs to `vitest`.

**The version of oxlint is the toolchain's.** A repository that imports oxlint itself declares the same range, so that only one is installed. This one does, and `lint/self/corpus/__tests__/oxlint-pin.test.ts` checks it.

### This repository's own exceptions

They are in `typescript.oxlint.overrides` of `studio.config.ts`, with their reasons. Module tests of the constructors may call `specification.*`. And `no-test-code-in-production` is off for the modules whose job is to work with a test tool ([which ones](https://github.com/jterrazz/package-test/blob/main/docs/concepts/architecture.md#the-source-trees)).

## What the toolchain judges, and what stays here

A rule that only says where a name may sit, or who may import whom, is left to a tool that already does it. These seven are:

| Rule                                         | Judged by          |
| -------------------------------------------- | ------------------ |
| `specs-root-holds-specifications-and-shared` | ls-lint            |
| `special-folder-in-closed-list`              | ls-lint            |
| `spec-file-in-a-specs-tree`                  | ls-lint            |
| `no-test-to-test-import`                     | dependency-cruiser |
| `fixtures-imported-by-tests-only`            | dependency-cruiser |
| `no-second-test-runtime`                     | dependency-cruiser |
| `no-unpublished-subpath`                     | dependency-cruiser |

Three limits come with these tools:

- ls-lint never judges a file at the project's root, so a `.spec.ts` there is left to `file-suffix-matches-place`.
- dependency-cruiser reads the folders of the project, and never a file at its root. A root `vitest.config.ts` that imports an unpublished entry goes unseen.
- It follows imports alone, so `vi.mock('./x.fixtures.js')` is not one.

Four rules stay custom, because neither tool can say them:

| Rule                             | Why it stays                                                                                                                                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-snapshot-folder`             | It refuses a list of names (`__snapshots__`, `golden`, `goldens`, `snapshots`), which ls-lint cannot write, and reads what a folder holds                                                                   |
| `reserved-folder-in-closed-list` | It depends on what the folder holds: `fixtures/` with no spec, `__setup__/` with data                                                                                                                       |
| `file-suffix-matches-place`      | It judges a file at the root, and whether a test uses a runner                                                                                                                                              |
| `no-test-code-in-production`     | Test material is not a path: a `stubs/` folder counts only with a `*.stubs.ts`, and a file that is read is not imported. `test.production.imports` names exact file and specifier pairs for runtime engines |

For the packed file, the last rule is applied by the toolchain's Publish pass, with the two readers above.
