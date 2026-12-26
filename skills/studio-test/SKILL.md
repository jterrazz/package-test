---
name: studio-test
description: 'Testing conventions for @jterrazz projects: the nine kinds (module, integration, component, website, mobile, api, job, cli, lint) plus the repository suite, vitest, real services, golden files, doubles. Use when writing, organizing, or debugging ANY test in a jterrazz repo, a plain module test included.'
metadata:
    version: '17'
---

# `@jterrazz/test`

Choose the test that exercises the behavior. The chapters below give the details and the package types give the API.

Resolve each chapter from the consuming project. For example, open `node_modules/@jterrazz/test/docs/start/getting-started.md` for the first chapter. Use the part after `#` to find the heading.
Check the version at the resolved package root against the project lockfile. If a page is missing or the versions differ, open the same `docs/` path in a local `package-test` checkout at the locked version. If neither copy is available, say what you could not verify.

Start with `@jterrazz/test/docs/start/getting-started.md` for the five ideas and a first spec.
Prefer an end-to-end test through the surface people use. Exercise a published package from its packed tarball. Use a module test for a pure algorithm or a failure no end-to-end path provokes (`@jterrazz/test/docs/concepts/conventions.md#which-test-earns-its-place`).

**Check the runner.** The specifications below use Vitest. With Vitest on Node or Bun, use `mockOf<T>()` for an injected interface. Under `bun test`, write plain tests with the runner globals. Use global `vi.fn()` for each method the subject calls because `mockOf<T>()` refuses that runner. Run `ruleTester()` in a Vitest project.

## Which kind of test fits?

Take the first match. It determines the file, constructor and test project (`@jterrazz/test/docs/start/getting-started.md#which-kind-of-test`).

1. A whole served page in a browser? → **website**, `specs/website/<domain>/<aspect>.spec.ts`
2. A component (React, a DOM function, a hook)? → **component**, `__tests__/<file>.test.tsx` in the folder of `<file>.tsx`
3. A screen on a simulator? → **mobile**, `specs/mobile/<domain>/<aspect>.spec.ts`
4. Answers HTTP, in this process or deployed at a url? → **api**, `specs/api/<resource>/<action>/<aspect>.spec.ts`, the folder derived from the route (`GET /events` gives `events/list/`); `specification.api({ url })` probes a deployed one, where a request that never answers is the result `unreachable: <reason>`, never a throw
5. Triggered by name, in-process? → **job**, `specs/job/<job>/<aspect>.spec.ts`
6. A binary? → **cli**, `specs/cli/<command>/<case>.spec.yaml` (or `<aspect>.spec.ts`)
7. A rule the project ships (a plugin, a checker, a preset)? → **lint**, `specs/lint/<rule>/<aspect>.spec.ts`; the rule's visitor alone is a module test on `ruleTester()`
8. A module needing a real service, or whose oracle is a golden? → **integration**, `specs/integration/<domain>/<aspect>.spec.ts`
9. A module alone? → **module**, `__tests__/<file>.test.ts` in the folder of `<file>.ts`
10. The repository itself, a suite over several apps? → **repository suite**, `specs/<suite>/<domain>/<aspect>.test.ts`

A spec file asks ONE question (its name, the aspect, never `misc`) of ONE subject (its folder), in one `describe` titled with the aspect; a module test `__tests__/<file>.test.ts(x)` holds one `describe` titled with the export it covers. `typescript fix` splits, moves and retitles (`@jterrazz/test/docs/concepts/conventions.md#one-file-one-subject`).

## An API spec with Vitest

```typescript
import { specification } from '@jterrazz/test';
import { postgres } from '@jterrazz/test/services';
// specs/api/api.specification.ts: the runner, once per suite, at the specification root
import { afterAll } from 'vitest';

export const { api, cleanup } = await specification.api({
    server: () => ({ request: () => new Response('ok') }),
    services: { db: postgres() },
});

afterAll(cleanup);
```

```typescript
// specs/api/users/create/shape.spec.ts: POST /users
import { file } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { api } from '../../api.specification.js';

describe('shape', () => {
    test('creates a user', async () => {
        // Given - an empty users table
        const result = await api.request(file('./__requests__/create-user.http'));

        // Then - the response and the row it wrote
        expect(result.response).toMatch(file('./__expected__/user-created.http'));
        await expect(result.table('users')).toMatch([[1, 'Alice']]);
    });
});
```

- One chain: zero or more setups, exactly ONE action; every assertion through `expect()`.
- The runner is destructured under its canonical name, with `afterAll(cleanup)`.
- Every test carries a `// Given -` line, then a `// Then -` line.

## What goes wrong most

- **A bare string where a file is meant.** `.seed('users.sql')` does not compile. Name the disk with `file('./__seeds__/users.sql')` or `directory(...)`, relative to the spec, in the test that reads it.
- **A probe where the whole result belongs.** Compare a response, a json, a table or an output WHOLE, written in place (``toMatch(`HTTP/1.1 200 OK ...`)``) or in `__expected__/` when several tests share it; add one precise assertion only if one property is the subject (`@jterrazz/test/docs/reference/assertions.md`).
- **A value that moves.** A `{{token}}`, never a literal; `TEST_UPDATE=1` writes the expected value, then read the diff (`@jterrazz/test/docs/reference/tokens.md`).
- **A double before the real thing.** The real thing, then a declared service, then a stub (`.intercept()`), then a typed double for the selected runner. Take the first rung that fits (`@jterrazz/test/docs/reference/time-and-doubles.md#the-doubles-ladder`). A call that must not happen is `http.never(...)` (`@jterrazz/test/docs/reference/stubs.md`).
- **Time.** `clock` only: `.clock('<iso>')` on a chain, `using _ = clock.at('<iso>')` in scope; never `vi.useFakeTimers` (`@jterrazz/test/docs/reference/time-and-doubles.md#the-clock`).
- **A folder that is no subject, spelt otherwise than `__<word>__/`.** `__setup__/`, `__seeds__/`, `__requests__/`, `__expected__/`, `__fixtures__/` are the closed list under `specs/`, and `__tests__/` the one in a code root; what several leaves share sits in the lowest folder they share (the specs root's for several specifications) (`@jterrazz/test/docs/concepts/conventions.md#the-naming-recap`).
- **A screenshot where the outline belongs.** A rendered view is a text golden first; a PNG under `__expected__/` is kept only for a paint recipe no text states, exact, cropped, and within the cap and budget `pixel-golden-within-budget` holds (`@jterrazz/test/docs/guides/component-specs.md#pixel-goldens-a-curated-exact-set`).
- **A partial element name.** Names are exact: `link('Articles')` does not reach "Read Articles"; scope with `within(...)` (`@jterrazz/test/docs/reference/visitor.md`).
- **An `expect` in a scenario, a helper or a loop.** A scenario is the When; a helper returns what it reads; a loop asserts nothing over an empty collection.
- **Awaiting a sync matcher, or not awaiting an IO one.** A table, a directory and a page-captured subject are awaited; the types say which.
- **A setting every chain of a file repeats.** State it once, on a view: `const morning = api.with({ clock, headers })` (`@jterrazz/test/docs/concepts/conventions.md#what-a-file-shares`).

## Read next

| The test you are writing, or the question       | Chapter                                                                                   |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| install, the vitest config, the `test()` preset | `@jterrazz/test/docs/start/set-up-a-project.md`                                           |
| module                                          | `@jterrazz/test/docs/guides/module-tests.md`                                              |
| integration                                     | `@jterrazz/test/docs/guides/integration-specs.md`                                         |
| component                                       | `@jterrazz/test/docs/guides/component-specs.md`                                           |
| website                                         | `@jterrazz/test/docs/guides/website-specs.md`                                             |
| mobile                                          | `@jterrazz/test/docs/guides/mobile-specs.md`                                              |
| api                                             | `@jterrazz/test/docs/guides/api-specs.md`                                                 |
| job                                             | `@jterrazz/test/docs/guides/job-specs.md`                                                 |
| cli, and a `<case>.spec.yaml`                   | `@jterrazz/test/docs/guides/cli-specs.md`, `@jterrazz/test/docs/guides/spec-documents.md` |
| lint: a rule over a tree, or alone              | `@jterrazz/test/docs/guides/lint-specs.md`                                                |
| what the network replies                        | `@jterrazz/test/docs/reference/stubs.md`                                                  |
| a database, a cache, a process                  | `@jterrazz/test/docs/reference/services.md`                                               |
| the clock, a port double                        | `@jterrazz/test/docs/reference/time-and-doubles.md`                                       |
| naming an element on any surface that draws     | `@jterrazz/test/docs/reference/visitor.md`                                                |
| a matcher, sync or awaited                      | `@jterrazz/test/docs/reference/assertions.md`                                             |
| a `{{token}}`, or update mode                   | `@jterrazz/test/docs/reference/tokens.md`                                                 |
| why a convention holds, what review judges      | `@jterrazz/test/docs/concepts/conventions.md`                                             |
| a rule id, a finding, the ratchet               | `@jterrazz/test/docs/reference/linting.md`                                                |
| anything else: the API is the types             | `@jterrazz/test/docs/README.md`, the manual's map                                         |
