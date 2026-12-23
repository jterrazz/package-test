# Getting started

At the end of this page an HTTP API backed by SQLite has its first green test, and you know which kind of test to write next. It takes no Docker.

The example assumes a [Hono](https://hono.dev) app in `src/app.ts`, built by a `createApp({ databaseUrl })` function, and a database schema in `schema.sql`. Your project uses Node 24 and ES modules.

## 1. Install

```bash
npm install -D @jterrazz/test @jterrazz/typescript vitest better-sqlite3
```

The first three are always needed. `better-sqlite3` is there because this test uses SQLite. Another kind of test asks for another package, and the error names it when it is missing ([What to install](set-up-a-project.md#what-to-install)).

## 2. Say what the project is

```typescript
// studio.config.ts
import { test } from '@jterrazz/test/config';
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({
    kind: 'api',
    platform: 'node',
    presets: [test()],
});
```

This is the only settings file you write. `kind` and `platform` describe an HTTP service on Node, and an application kind also asks for `"private": true` in `package.json` ([every kind and platform](https://github.com/jterrazz/package-typescript/blob/main/docs/start/getting-started.md#1-declare-what-the-project-is)). `test()` adds this package: its vitest defaults and its conventions.

Now let the toolchain write the files that follow from it, `vitest.config.ts` among them:

```bash
npx typescript fix
```

You never edit those files. The test projects are read off your folders: `specs/api/` makes a vitest project named `api`, and the `*.test.ts` files beside your modules make one named `unit`.

## 3. Build the runner, once per suite

A **runner** is the object your tests call. One file builds it for the whole suite:

```typescript
// specs/api/api.specification.ts
import { specification } from '@jterrazz/test';
import { sqlite } from '@jterrazz/test/services';
import { afterAll } from 'vitest';

import { createApp } from '../../src/app.js';

export const { api, cleanup } = await specification.api({
    services: { db: sqlite({ init: './schema.sql' }) },
    server: ({ db }) => createApp({ databaseUrl: db.connectionString }),
});

afterAll(cleanup);
```

`server` returns your app, wired to a real SQLite database made from `schema.sql`. The app runs inside the test process. Each worker gets its own copy of the database, and every test starts from empty tables.

`sqlite` comes from `@jterrazz/test/services` and not from the root, so a test that starts no service loads none. `npx typescript fix` moves an import that is on the wrong entry (rule `service-or-stub-from-its-subpath`).

> Not on Hono? Express and Fastify need a small wrapper and an OpenAPI document. [API specs](../guides/api-specs.md#an-app-that-is-not-hono) shows both.

## 4. Write the test

```typescript
// specs/api/users/list/shape.spec.ts
import { file } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { api } from '../../api.specification.js';

describe('shape', () => {
    test('lists the users the database holds', async () => {
        // Given - two users, from the seed beside the test
        const result = await api.seed(file('./__seeds__/two-users.sql')).get('/users');

        // Then - the whole response
        expect(result.response).toMatch(`
            HTTP/1.1 200 OK
            content-type: application/json

            {"users": [{"id": 1, "name": "Alice"}, {"id": 2, "name": "Bob"}]}
        `);
    });
});
```

```sql
-- specs/api/users/list/__seeds__/two-users.sql
INSERT INTO users (name) VALUES ('Alice'), ('Bob');
```

The path tells the story: the folder `users/list/` is `GET /users`, and the file name `shape` is the question asked about it. The one `describe` repeats that name. Each test carries a `// Given -` line and a `// Then -` line, so a reader sees what was set up and what is claimed.

To avoid typing the expected response, leave it empty (`toMatch('')`) and run once with `TEST_UPDATE=1`. The framework writes what came back, with `{{tokens}}` where values move. Read the diff before you commit it: it is now what you claim ([Update mode](../reference/tokens.md#update-mode-tokens-are-preserved)).

## 5. Run it

```bash
npx vitest --run --project api
```

The test passes. The run may still fail, for a good reason: after the last test it names every route of the app that no test reached. To accept that debt for now, record it:

```bash
TEST_UPDATE=1 npx vitest --run --project api
```

The count goes into `.studio/baseline.json`, which you commit. From there it can only go down, and there is no switch to turn the check off ([Route coverage](../guides/api-specs.md#route-coverage)).

`npx vitest --run` runs every project. Put it in `package.json` as `"test": "vitest --run"`.

## 6. Check the conventions

```bash
npx typescript check
```

This runs the test conventions with the rest of the toolchain, since `test()` turned them on in step 2. A finding says what it found, why, and how to fix it.

## What you commit

| Path                                                                       | Commit it? | Why                                                                |
| -------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------ |
| `studio.config.ts`                                                         | yes        | The one file you write                                             |
| `vitest.config.ts`, `oxlint.config.ts`, `oxfmt.config.ts`, `tsconfig.json` | yes        | Written by `typescript fix`; your editor reads them by name        |
| `.studio/`                                                                 | yes        | The recorded debt; the next run is judged against it               |
| `.artifacts/`                                                              | no         | Caches and reports, rewritten by every run: add it to `.gitignore` |

## Which kind of test

First ask whether the test should exist. A behaviour a user relies on is tested end to end, through the surface that user meets. A module test is kept for a pure algorithm, or for a failure no end-to-end path can provoke ([Which test earns its place](../concepts/conventions.md#which-test-earns-its-place)).

Then ask these questions in order. The first yes is the kind, and the kind decides where the file lives, what builds its runner and which vitest project runs it.

<!-- GENERATED:fork. Do not edit by hand; run `npm run docs`. Source: lint/consumer/catalogue/fork.ts -->

| Question                                                               | Kind             | Lives at                                         | Constructor                   | Project       | Read                                                                                         |
| ---------------------------------------------------------------------- | ---------------- | ------------------------------------------------ | ----------------------------- | ------------- | -------------------------------------------------------------------------------------------- |
| Does it render in a browser as a whole served page?                    | website          | `specs/website/<domain>/<aspect>.spec.ts`        | `specification.website()`     | `website`     | [Website specs](../guides/website-specs.md)                                                  |
| Does it render as a component (React, a DOM function, a hook)?         | component        | `__tests__/<file>.test.tsx` by `<file>.tsx`      | none, the `component` chain   | `component`   | [Component specs](../guides/component-specs.md)                                              |
| Does it render on a simulator?                                         | mobile           | `specs/mobile/<domain>/<aspect>.spec.ts`         | `specification.mobile()`      | `mobile`      | [Mobile specs](../guides/mobile-specs.md)                                                    |
| Does it answer HTTP, in this process or deployed at a url?             | api              | `specs/api/<resource>/<action>/<aspect>.spec.ts` | `specification.api()`         | `api`         | [API specs](../guides/api-specs.md)                                                          |
| Is it triggered by name, in-process?                                   | job              | `specs/job/<job>/<aspect>.spec.ts`               | `specification.job()`         | `job`         | [Job specs](../guides/job-specs.md)                                                          |
| Is it a binary?                                                        | cli              | `specs/cli/<command>/` (+ `<case>.spec.yaml`)    | `specification.cli(bin)`      | `cli`         | [CLI specs](../guides/cli-specs.md), [Spec documents](../guides/spec-documents.md)           |
| Is it a rule the project ships: a plugin, a checker, a preset?         | lint             | `specs/lint/<rule>/<aspect>.spec.ts`             | `specification.lint()`        | `lint`        | [Lint specs](../guides/lint-specs.md)                                                        |
| Is it a module that needs a real service, or whose oracle is a golden? | integration      | `specs/integration/<domain>/<aspect>.spec.ts`    | `specification.integration()` | `integration` | [Integration specs](../guides/integration-specs.md)                                          |
| Is it a module alone?                                                  | module           | `__tests__/<file>.test.ts` by `<file>.ts`        | none                          | `unit`        | [Module tests](../guides/module-tests.md)                                                    |
| Is it the repository itself, a suite over several apps?                | repository suite | `specs/<suite>/<domain>/<aspect>.test.ts`        | none                          | any name      | [Conventions § The third door](../concepts/conventions.md#the-third-door-a-repository-suite) |

<!-- /GENERATED:fork -->

The order matters. A page served over HTTP is a website and not an API, because the first question already caught it. The table is also complete: a folder under `specs/` is one of these kinds, a repository suite, or a special folder the kinds share.

The kind follows the subject, not the machinery around it. A component needs a real browser and still sits beside its code, because it is one unit. A module that needs a real database sits under `specs/integration/`, because it is tested assembled with that database.

| File                      | What it holds                               |
| ------------------------- | ------------------------------------------- |
| `.test.ts`, `.test.tsx`   | One unit, beside its code                   |
| `.spec.ts`                | An assembled product, under `specs/<kind>/` |
| `<case>.spec.yaml`        | A command-line session, written as data     |
| `<kind>.specification.ts` | The file that builds a runner               |

## Next

- [How a test reads](../concepts/how-a-test-reads.md): the five ideas behind every test you just saw.
- [Set up a project](set-up-a-project.md): every package a kind needs, and how to change a default.
- [Conventions](../concepts/conventions.md): what the checker asks of a test, and why.
