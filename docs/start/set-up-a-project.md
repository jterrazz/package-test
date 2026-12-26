# Set up a project

What to install for each kind of test, how to change a vitest default, and how to turn the conventions on or off. [Getting started](getting-started.md) covers the minimum; come here for the second kind of test.

## What to install

Three packages are always needed:

```bash
npm install -D @jterrazz/test @jterrazz/typescript vitest
```

`vitest` 5.0.4 or newer runs the tests. [`@jterrazz/typescript`](https://github.com/jterrazz/package-typescript) 12 or 13 is the toolchain whose settings file and message format this package uses.

Then install what the subject needs. Each row is loaded the first time a test asks for it, so a project that tests no page installs no browser.

| To test                | Install                                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| A website              | `playwright`, then `npx playwright install --only-shell chromium` once                                            |
| A component            | The same setup as the website, `@vitest/browser-playwright`, `vitest-browser-react`, `vite`, `react`, `react-dom` |
| A mobile screen        | `appium`, `webdriverio`, then `npx appium driver install xcuitest`                                                |
| With `postgres()`      | `testcontainers`, `pg`, and a running Docker                                                                      |
| With `redis()`         | `testcontainers`, `redis`, and a running Docker                                                                   |
| With `sqlite()`        | `better-sqlite3`, no Docker                                                                                       |
| A lint rule            | `oxlint`                                                                                                          |
| With a coverage report | `@vitest/coverage-v8`                                                                                             |

An API reached at a deployed `url` needs nothing more. Neither do stubs: `msw`, which delivers them, comes with the package.

### Project requirements

- **ES modules.** Set `"type": "module"` in `package.json`. A specification file awaits its constructor at the top level, which only a module can do. Naming the config files `.mts` works too.
- **Node 24 or newer.**
- **A tsconfig that knows `using` and top-level await.** Tests pin time with `using _ = clock.at(...)`. The toolchain's preset sets it all: `"extends": "@jterrazz/typescript/tsconfig/node"`. By hand, that is `target` and `lib` at `ESNext`, and `module` at `ESNext` or `NodeNext`.
- **For an API, an app that answers `request(path, init)`** with a Fetch `Response`. Hono does. Any other framework needs [a small wrapper](../guides/api-specs.md#an-app-that-is-not-hono).

### When a package is missing

The error names the package and the command, for the package manager your lockfile names:

```text
found: sqlite() requires `better-sqlite3`, and it is not installed
why: Every seam is an optional peer of @jterrazz/test, installed by the project that specifies through it.
fix: pnpm add -D better-sqlite3; under pnpm the binding is not built unless the package is listed: add "better-sqlite3" to `onlyBuiltDependencies` in package.json (or `only-built-dependencies` in .npmrc) and reinstall
read: docs/reference/linting.md#seam-is-an-optional-peer
```

A native package can also be installed and still not built. npm since 11, pnpm since 10 and bun since 1.2 hold back a dependency's install script by default. `better-sqlite3` 13 ships its binding ready made and loads anyway. With 12, the first `sqlite()` says how to build it:

```text
found: sqlite() found `better-sqlite3`, and its native binding is not built
why: A native peer is built by its install script, and npm runs a dependency's install script only once it is told to.
fix: npm install-scripts approve better-sqlite3 && npm rebuild better-sqlite3
read: docs/start/set-up-a-project.md#what-to-install
```

### Versions that move together

- **Playwright has one version for the whole project.** This package asks for the exact version it is tested on. Two versions on one machine each need their own Chromium, and `typescript doctor` names the one that is missing.
- **The default headless tests need only the shell.** Run `npx playwright install chromium` instead if you also need a visible browser, the full Chromium channel or the browser checks in `typescript doctor`.
- **The browser provider follows vitest.** `@vitest/browser-playwright` requires `vitest` at exactly its own version. Upgrade both in one command: `npm install -D vitest@5.1.2 @vitest/browser-playwright@5.1.2`. When they differ, `component()` names both.
- **Vite is `^6.4 || ^7 || ^8`** for a component test.
- **A Playwright major can reword a page outline.** Every committed `.aria.yaml` file then moves with it, in one `TEST_UPDATE=1` run.
- **The vitest floor of 5.0.4 is there for `msw` 3.** It is the first vitest whose mocker accepts that version. Under an older one, two copies of `msw` land in `node_modules` and a component test finds the wrong one.

Why vitest 5 alone, and why each of these packages is optional: [ADR-008](https://github.com/jterrazz/package-test/blob/main/docs/decisions/008-vitest-5-node-24-and-the-native-seams-as-optional-peers.md).

To try a version of the framework that is not released yet, install the tarball `npm pack` writes, never a `file:` link. A link makes the project see vitest's types twice, and the matchers disappear on one of the copies. The toolchain has [the full recipe](https://github.com/jterrazz/package-typescript/blob/main/docs/guides/install-an-unreleased-build.md).

## The vitest config

You do not list your test projects. They are read off the folders you keep:

| In the tree                                      | Makes the vitest project    |
| ------------------------------------------------ | --------------------------- |
| `specs/api/`, `specs/cli/`, `specs/website/` ... | `api`, `cli`, `website` ... |
| `*.test.ts` beside the code                      | `unit`                      |
| `*.test.tsx` beside the code                     | `component`                 |

You write something only when a project departs from what its folder gives. Say why, in `reason`:

```typescript
// studio.config.ts
import { test } from '@jterrazz/test/config';
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({
    kind: 'website',
    platform: 'react',
    presets: [test()],
    test: {
        projects: {
            component: {
                reason: 'the app renders through its own Vite pipeline, inside its providers',
                vite: './vite.config.ts',
                wrap: './src/providers.tsx',
            },
        },
    },
});
```

Three things are refused, each with a message that sends you here:

- a project named after a kind the package does not have;
- a project with no `reason`, since a later reader could not tell a choice from a leftover;
- `projects` written as a list, when it is an object keyed by kind.

`npx typescript fix` then writes `vitest.config.ts`, and `typescript check` keeps it as written:

```typescript
import { vitestConfig } from '@jterrazz/test/vitest';

export default await vitestConfig(import.meta.url);
```

`typescript doctor` prints the projects it read off your folders. [Vitest projects](../reference/vitest-projects.md) lists every option, every default and the order projects run in.

### Move from a config written by hand

1. File each test under the folder of its kind.
2. Move the options you gave a project into `test.projects`, each with its reason.
3. Delete what [the defaults](../reference/vitest-projects.md#what-the-preset-sets) already say, such as a 30-second timeout.
4. Run `npx typescript fix`.
5. Add `.artifacts/` to `.gitignore`.

## Turning the conventions on

`presets: [test()]` turns them on. `npx typescript check` then runs the test rules with the rest of the toolchain: the oxlint plugin, the import and naming rules, and a checker that reads `specs/`. The linter finds them through one more file `typescript fix` writes:

```typescript
// oxlint.config.ts
import { oxlintConfig } from '@jterrazz/typescript/oxlint';

export default await oxlintConfig(import.meta.url);
```

A project that does not list `test()` runs none of these rules and writes its tests all the same. Nothing is guessed from your dependencies.

To set one rule apart, write it in `studio.config.ts` with its reason, never in the derived file. [Linting](../reference/linting.md#deviating-from-a-rule) shows how, and how to silence a single finding.

### A project run by `bun test`

Say so on the preset, and the conventions still hold:

```typescript
// studio.config.ts
import { test } from '@jterrazz/test/config';
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({
    kind: 'cli',
    platform: 'bun',
    presets: [test({ runner: 'bun' })],
    typescript: {
        tsconfig: {
            compilerOptions: { types: ['bun', 'bun-types/test-globals'] },
            reason: 'bun test puts describe, test, expect and vi in scope of a test file',
        },
    },
});
```

With pnpm, also add `bun-types` to your `devDependencies`: the compiler reads the types of those globals from it.

**A test file imports no runner.** `bun test` already gives it `describe`, `test`, `expect`, the hooks and `vi`:

```typescript
// src/__tests__/receipt.test.ts
import { clock } from '@jterrazz/test';

import { issueReceipt } from '../receipt.js';

describe('issueReceipt', () => {
    test('stamps the moment the receipt was issued', () => {
        // Given - the calendar pinned for this scope
        using _ = clock.at('2026-03-04T09:30:00Z');

        // Then - the stamp is the stated instant
        expect(issueReceipt(42).issuedAt).toBe('2026-03-04T09:30:00.000Z');
    });
});
```

An import from `bun:test` is refused, because it takes those globals away and the linter no longer sees your tests (rule `no-second-test-runtime`). The global `jest` is refused too, because the rules read `vi`.

| Under `bun test`                             | What you use                                                                     |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `clock`                                      | The same, with [one difference](../reference/time-and-doubles.md#under-bun-test) |
| `mockOf()`                                   | The global `vi.fn()` or `vi.spyOn()`; `mockOf()` refuses to run                  |
| `ruleTester()`                               | A project run by Vitest; it refuses to run here                                  |
| `specification.api()` and the other subjects | A project run by Vitest: they are not offered here                               |
| `vitest.config.ts`                           | Nothing: `typescript fix` writes none                                            |

[ADR-025](../decisions/025-a-project-run-by-bun-test-declares-its-runner.md) says why the runner is declared and never guessed.

## Pitfalls

- **Forgetting `afterAll(cleanup)` in a specification file.** The services outlive the suite and disturb the next one (rule `cleanup-passed-to-after-all`).
- **Importing a service or a stub from the root.** `postgres()` comes from `@jterrazz/test/services` and `http` from `@jterrazz/test/stubs`, so a test that needs neither loads neither. `npx typescript fix` moves the import (rule `service-or-stub-from-its-subpath`).
- **Importing from an entry that does not exist**, such as `@jterrazz/test/matchers`. Beside those three, the tool entries are `/vitest`, `/config`, `/oxlint` and `/schema` (rule `no-unpublished-subpath`).
- **Writing `browser:` in a config by hand.** `component()` sets the browser, its version and its service worker for you.
- **An `include` that names `.test.ts`.** It stops matching the moment `typescript fix` renames a file. The command lists every pattern it broke: update them in the same commit. The rule `include-points-at-a-folder` prevents the next one.
- **`typescript baseline` inside a workspace member hoisted by npm.** It cannot find oxlint there today. Run it from a folder where `node_modules/.bin/oxlint` resolves.

## Upgrading

<a id="from-17-to-18"></a>

A major version ships no automatic migration. [Upgrade](../guides/upgrade.md) lists, for each one, what to change by hand.

## Next

- [Which kind of test](getting-started.md#which-kind-of-test): the guide of the kind you just installed.
- [Vitest projects](../reference/vitest-projects.md): options, defaults, and what a run writes to disk.
- [Linting](../reference/linting.md): how to read a finding, and every rule.
