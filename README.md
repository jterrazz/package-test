# @jterrazz/test

A testing toolkit on vitest that starts what your test needs, runs one action,
and compares the whole result.

## Why it exists

Say you want to know that `GET /users` works. The usual test starts a database
by hand, sends the request, then checks that the status is 200. It passes on the
day the body comes back wrong, because nobody looked at the body.

Here the test names what it needs and states the whole answer:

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

The day the route breaks, the failure names the difference:

```text
Response status mismatch (the value in place)
  expected: 200
  received: 500
```

## How it works

You declare the surroundings once per suite. Each test is then one sentence: a
few setups, one action, one comparison.

```text
 what the suite needs
 (a database, a binary, a browser)
        │ started for you
        ▼
 setups ─▶ one action ─▶ the result
 .seed()   .get()          │
 .env()    .exec()         ▼
           .visit()  expect().toMatch()
```

- **What a test needs is declared.** `postgres()`, `redis()`, `sqlite()` and
  `process()` are started for you. Each worker gets its own database, reset
  before every test, so tests never disturb each other.
- **A result is compared whole.** The full response, table, output or page
  outline is written in the test, or in a file beside it. Values that move are
  written as `{{tokens}}`, and `TEST_UPDATE=1` fills in the expected text for you
  to review.
- **The conventions are checked, not remembered.** A linter says where a test
  lives and how it is named. Each finding says what it found, why it matters and
  how to fix it. This part is opt-in.

The same sentence works on nine kinds of subject:

| Kind                                            | What it tests                                       | Entry point                   |
| ----------------------------------------------- | --------------------------------------------------- | ----------------------------- |
| [Module](docs/guides/module-tests.md)           | One module, nothing started                         | plain vitest                  |
| [Integration](docs/guides/integration-specs.md) | A module with a real service, or against a file     | `specification.integration()` |
| [Component](docs/guides/component-specs.md)     | A React component, hook or DOM function in Chromium | `component.render()`          |
| [Website](docs/guides/website-specs.md)         | A served page, fetched or driven in a browser       | `specification.website()`     |
| [Mobile](docs/guides/mobile-specs.md)           | A native app on an iOS simulator                    | `specification.mobile()`      |
| [API](docs/guides/api-specs.md)                 | An HTTP app, in the test process or at a URL        | `specification.api()`         |
| [Job](docs/guides/job-specs.md)                 | A task triggered by name                            | `specification.job()`         |
| [CLI](docs/guides/cli-specs.md)                 | A command, in a fresh folder                        | `specification.cli()`         |
| [Lint](docs/guides/lint-specs.md)               | The lint rules a project ships                      | `specification.lint()`        |

## Install

You need Node 24, an ES module project, vitest 5 and `@jterrazz/typescript` 12 or 13.

```bash
npm install -D @jterrazz/test @jterrazz/typescript vitest
```

[`@jterrazz/typescript`](https://github.com/jterrazz/package-typescript) is the
toolchain that builds, type-checks and lints the project. Its command is named
`typescript`; it is not Microsoft's compiler. It is
[required](docs/start/set-up-a-project.md#what-to-install), and the test
conventions stay off until you ask for them.

A browser, a database driver or a simulator is installed only by a project that
tests with it. When one is missing, the error names the package.

[Getting started](docs/start/getting-started.md) takes you from here to a first
green test on an API with SQLite, without Docker.

## Find your way

| You want to                            | Read                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| Write a first test                     | [Getting started](docs/start/getting-started.md)                               |
| Know which kind of test you need       | [Which kind of test](docs/start/getting-started.md#which-kind-of-test)         |
| Set up a real project                  | [Set up a project](docs/start/set-up-a-project.md)                             |
| Understand the conventions             | [Conventions](docs/concepts/conventions.md)                                    |
| Start a database or a process          | [Services](docs/reference/services.md)                                         |
| Decide what the network replies        | [Stubs](docs/reference/stubs.md)                                               |
| Pin the time, replace a port           | [Time and doubles](docs/reference/time-and-doubles.md)                         |
| Click, fill and see on a screen        | [The visitor](docs/reference/visitor.md)                                       |
| Compare a result, or a moving value    | [Assertions](docs/reference/assertions.md), [Tokens](docs/reference/tokens.md) |
| Look up a rule                         | [Linting](docs/reference/linting.md)                                           |
| See every page, or change this package | [The map](docs/README.md)                                                      |

The API itself is the published types, which your editor reads. To browse them,
open `node_modules/@jterrazz/test/dist/`, starting with `index.d.ts`, or
[npm's Code tab](https://www.npmjs.com/package/@jterrazz/test?activeTab=code).
Coding agents start from [the test skill](skills/studio-test/SKILL.md).

## License

[MIT](LICENSE)
