# Lint specs (`specification.lint`)

Test the lint rules you publish. The real linters run over a small sample project, and you compare their whole report. You need this only if you write rules for others.

```typescript
import { directory } from '@jterrazz/test';
// specs/lint/no-module-mock/no-module-mock.spec.ts
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('no-module-mock', () => {
    test('rejects an allow-list entry with no reason', async () => {
        // Given - a module on the allow-list, and no reason beside it
        const result = await lint
            .rules({ 'acme/no-module-mock': ['error', { modules: [{ module: 'x', reason: '' }] }] })
            .fixture(directory('./__fixtures__/allow-listed/'))
            .run();

        // Then - the finding, where it fires, with its lesson
        expect(result.report).toMatch(`
            src/storage.test.ts:5:1  acme(no-module-mock)
                found: "x" is on the \`modules\` allow-list with no reason
                why: A test doubles a PORT, never a module.
                fix: state why no consumer can inject it
                read: docs/reference/linting.md#no-module-mock
        `);
    });
});
```

## What it specifies

One question: when this project is linted, which rule reports, where, and what does it say? The report is what your rule's users read, so the test compares it word for word.

It works for an oxlint plugin, for a checker that reads several files, and for the laws of a `@jterrazz/typescript` preset. It never lints your repository itself: that is `typescript check`.

To try a rule on one line of code, [`ruleTester()`](#a-rule-alone-ruletester) is faster.

## The constructor

```typescript
import { specification } from '@jterrazz/test';
// specs/lint/lint.specification.ts
import { afterAll } from 'vitest';

import { recommendedRules } from '../../dist/oxlint.js';

export const { lint, cleanup } = await specification.lint({
    config: { categories: { correctness: 'off' }, rules: recommendedRules },
    plugins: ['../../dist/oxlint.js'],
});

afterAll(cleanup);
```

The example is a package that builds its plugin to `dist/oxlint.js`. Use the path your build writes, or your package's published name (`'@acme/lint/oxlint'`). Build first: the plugin is loaded from what was built.

A preset is tested the same way. Here `acme()` is the preset that package publishes:

```typescript
import { specification } from '@jterrazz/test';
// specs/lint/preset-lint.specification.ts
import { afterAll } from 'vitest';

import { acme } from '../../dist/config.js';

export const { lint, cleanup } = await specification.lint({ presets: [acme()] });

afterAll(cleanup);
```

### Options

Name at least one linter: a plugin, a config, a checker or presets.

| Option     | What it does                                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `plugins`  | oxlint plugins: paths from this file's folder, or package names. You install `oxlint` yourself                                           |
| `config`   | The oxlint config: `rules`, `settings`, `categories`, `overrides`. Alone, it runs oxlint's built-in rules                                |
| `presets`  | Presets whose laws are run, on top of the base one. `[]` runs the base preset alone                                                      |
| `checkers` | Commands that print one finding a line ([the format](#what-run-runs))                                                                    |
| `settings` | What the project adds beside its presets, written as in `studio.config.ts`: `typescript: { names, architecture: { layers } }`, `optOuts` |
| `root`     | Where plugins and commands are found, when the search is not enough (rule `no-redundant-root`)                                           |

`config` refuses `jsPlugins`, since `plugins` states them. `cleanup` goes to `afterAll` as everywhere, although nothing was started.

Give each linter its own specification file. Otherwise a sample made for the plugin is judged by the checker too, and its report shows things it was not built for.

## The chain

| Step                                       | What it does                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `.fixture(directory('./__fixtures__/x/'))` | Copies the sample project into a new folder; `file()` copies one file                   |
| `.rules({ ... })`                          | Sets rules and their options for this test, over `config`. Refused when no oxlint runs  |
| `.run()`                                   | Runs the linters                                                                        |
| `.run({ fix: true })`                      | Applies the fixes of oxlint and the checkers, then lints again. Preset laws have no fix |
| `.run({ args })`                           | Passes arguments to every checker, before the folder                                    |

## The result

| Member                   | What it gives you                             |
| ------------------------ | --------------------------------------------- |
| `result.report`          | Every finding, as text                        |
| `result.file(path)`      | A file after the run, for example once fixed  |
| `result.directory(path)` | A folder, compared whole with an expected one |

### The report

A finding is one line with its place and its rule, then its message:

```text
specs/app/widget/widget.test.ts:8:36  acme(no-sleep)
    found: an arbitrary sleep in a test
    why: No arbitrary sleep in any test file.
    fix: wait on what the sleep stands for
    read: docs/reference/linting.md#no-sleep
```

Findings are sorted by file, line and column, whichever linter found them. Totals and summaries are left out. A clean project is the empty text: `expect(result.report).toMatch('')`.

`TEST_UPDATE=1` rewrites the report in your test. When you reword a message, the report changes, and it should: the message is what your users read.

### What `.run()` runs

1. **oxlint**, when you gave `plugins` or `config`, with `--format=unix`. Its config is written outside the sample. The chain's `.rules()` win over `config.rules`.
2. **Each checker**, as `<command> <args> .`, from the sample's folder. It is found in your `node_modules/.bin`. It must print `<file>:<line>:<column>: error <plugin>(<rule>): <message>`.
3. **The presets' laws**: the architecture check over every `layers`, and each `names` rule. A finding about a whole file or folder is placed at `:1:1`.

`presets` does not run a preset's own oxlint rules. Test those as any plugin, with `plugins` and `config`, so that a report holds only what you named.

A linter that fails without a finding is an error, and never a clean project: a plugin that does not load, a config that cannot be built, a checker that cannot start. The same goes for a report in oxlint's framed format.

### One module graph per worker

The files of a worker share their modules (`isolate: false`), which is faster. It is safe because each linter is a separate process. If your specs keep state in a module, set `isolate: true` for the `lint` project in `studio.config.ts`, with your reason.

## A rule alone: `ruleTester()`

It is oxlint's own `RuleTester`, connected to vitest. Write it as a module test beside the rule:

```typescript
// src/rules/__tests__/no-sleep.test.ts
import { ruleTester } from '@jterrazz/test';

import { noSleep } from '../no-sleep.js';

ruleTester().run('no-sleep', noSleep, {
    invalid: [
        {
            code: 'await new Promise((r) => setTimeout(r, 100));',
            errors: [{ column: 25, line: 1, messageId: 'slept' }],
            filename: '/project/specs/api/users/list.spec.ts',
        },
    ],
    valid: ['await waitUntil(() => ready);'],
});
```

**Every error states its `line` and `column`.** A count or an empty list is refused, because it would pass for a report on the wrong place.

**Columns start at 0 here, and at 1 in a report.** Each keeps the convention of its tool, so the finding above is `:1:26` in a lint spec.

**It needs Vitest.** Under `bun test`, `ruleTester()` refuses to start: it declares its cases with Vitest. Vitest may itself run on Bun, with an oxlint whose `RuleTester` accepts that runtime (1.98 does, 1.89 does not). Test your rules from a project run by Vitest.

## Test a pack of test rules

A package whose rules must run inside another project's vitest can prove it so. Start a nested `vitest` over a sample project with a [CLI spec](cli-specs.md). Give that project a reporter that prints one line per finding, and compare the output whole.

## Pitfalls

- **Testing an old build.** Build before the lint project runs, or you judge the previous rules.
- **Shortening the report to rule names.** You would stop testing the message.
- **A message that contains a token.** One that shows `{{uuid}}` is read as a token. Write `{{string}}` there ([Known limitations](../reference/tokens.md#known-limitations)).

## Next

- [Assertions](../reference/assertions.md): compare a report, a file or a folder.
- [CLI specs](cli-specs.md): the same samples, for a command of your own.
