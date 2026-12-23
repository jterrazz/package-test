# API specs (`specification.api`)

Send your HTTP API a real request, and compare the whole answer and what it left in the database. Your app runs in the test process, wired to services the framework starts. An API that is already deployed is tested the same way, [at its `url`](deployed-api-specs.md).

```typescript
test('returns 404 with a useful body', async () => {
    // Given - empty database
    const result = await api.get('/users/999');

    // Then - the whole response, written in place
    expect(result.response).toMatch(`
        HTTP/1.1 404 Not Found

        {"error": "User 999 not found"}
    `);
});
```

## What it specifies

One question: given this state and this request, what does the app answer, and what does it leave behind? The request goes through the routing, the middleware, the handler and the database writes.

A handler called on its own is a [module test](module-tests.md). A repository class with a real database and no HTTP is an [integration spec](integration-specs.md).

```text
 the test process
┌───────────────────────────────┐
│ test ──request──▶ your app    │
│  ▲                  │         │
│  └────response──────┤         │
└─────────────────────┼─────────┘
                      ▼
          postgres, redis, sqlite
          (one set per worker)
```

Because the app shares the test's process, you can decide what the network replies with `.intercept()` and what time it is with `.clock()`. What only the shipped artefact shows, such as its Dockerfile or its certificate, is met at its `url`.

## The constructor

```typescript
import { specification } from '@jterrazz/test';
import { postgres, redis } from '@jterrazz/test/services';
// specs/api/api.specification.ts
import { afterAll } from 'vitest';

import { compose } from '../../src/composition/compose.js';
import type { App } from '../../src/composition/compose.js';
import { testConfig } from './__setup__/config.js';
import { idleMailer } from './__setup__/mailer.js';

let app: App | undefined;

export const { api, cleanup } = await specification.api({
    services: {
        db: postgres(), // → reported as "db", init from docker/db/
        analyticsDb: postgres(), // → "analytics-db", init from docker/analytics-db/
        cache: redis(), // → "cache"
    },
    // testConfig points the app's configuration at each started service
    server: (services) => {
        app = compose(testConfig(services), { mailer: idleMailer });
        return app.server;
    },
    // root: absent, so auto-discovery (see below)
});

afterAll(async () => {
    await app?.[Symbol.asyncDispose]();
    await cleanup();
});
```

Build the app the way your process entry does, and hand it a configuration that points at the started services. Replace by name the parts a test must not reach for real, such as a mailer.

The framework stops the services it started, and never the app you built on them. So `afterAll` disposes the app first, then calls `cleanup`. The toolchain explains `compose()` in [The composition root](https://github.com/jterrazz/package-typescript/blob/main/docs/concepts/the-composition-root.md).

A `postgres()` runs `docker/<service>/init.sql` when it starts, where `<service>` is its key in kebab-case. `sqlite()` takes its schema from its own option ([Services](../reference/services.md#dockerserviceinitsql)).

### Options

| Option     | Required                | What it does                                                                                                                     |
| ---------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `services` | when the app needs some | The services to start, by name: `postgres()`, `redis()`, `sqlite()` ...                                                          |
| `server`   | yes, or `url`           | `(services) => app`, typed from the services you declared                                                                        |
| `url`      | yes, or `server`        | The address of a deployed API                                                                                                    |
| `root`     | no                      | Where the project sits, when [the search](../reference/services.md#root-auto-discovery) is not enough (rule `no-redundant-root`) |

Exactly one of `server` and `url` is given. Both, neither, or a `url` that is not `http(s)` is refused before anything starts. So are `services` or `root` beside a `url`, since a deployed API has its own services. A `url` takes [four more options](deployed-api-specs.md#options).

## The chain

### Setups

| Setup                                               | What it does                                                                                  |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `.seed(file('./__seeds__/file.sql'))`               | Loads the SQL file into the database                                                          |
| `.seed(file('./__seeds__/file.sql'), { database })` | Names the database, [when there are several](../reference/services.md#the-database-rule)      |
| `.headers({ 'Name': 'value' })`                     | Sets request headers; repeated calls merge                                                    |
| `.intercept(stub)`                                  | Replies to an outgoing call with a declared [stub](../reference/stubs.md)                     |
| `.intercept(trigger, response)`                     | The same, written in place for a single case                                                  |
| `.clock('2026-03-04T09:30:00Z')`                    | Pins the app's `Date` until the action resolves                                               |
| `api.with({ clock, headers })`                      | A runner whose every chain [starts with these](../concepts/conventions.md#what-a-file-shares) |

Every database is reset at the start of every chain. A test never depends on the one before, and a story in several steps is told by a seed (rule `sequence-expressed-by-seeding`).

Stubs are strict: once a chain declares one, an outgoing request that no stub answers fails the test ([why](../reference/stubs.md#strict-by-construction)).

### Actions

One per chain, always last (rule `one-terminal-action-per-chain`):

| Action                                       | What it sends                                              |
| -------------------------------------------- | ---------------------------------------------------------- |
| ``.request(`POST /users ...`)``              | The complete request written in the test                   |
| `.request(file('./__requests__/file.http'))` | The complete request in a file, when several tests send it |
| `.get(path, { params }?)`                    | A GET                                                      |
| `.post(path, body?, { params }?)`            | A POST                                                     |
| `.put(path, body?, { params }?)`             | A PUT                                                      |
| `.delete(path, { params }?)`                 | A DELETE                                                   |

**A body** is an object, sent as JSON, or a file: `.post(path, file('./__requests__/order.json'))`. A `.json` file is parsed and sent as that value; any other extension is sent as its text. The body of a `.request()` is sent as written, only trimmed at both ends.

**A route with parameters** is written the way the app declares it, with its values beside it:

```typescript
await api.get('/indicators/:symbol/chart', { params: { symbol: 'btc' } });
```

The type asks for every `:name` and refuses any other (rule `route-written-as-template`), and each value is URI-encoded. The template tells the reader, the linter and route coverage that `btc` is a value. `{ params: {} }` says that a path is the route itself.

A chain takes no label. The test's name is its only description (rule `no-chain-label`).

### `.http` request files: full format

A request is a first line, headers, a blank line, then a body. An expected response is the same with a status line:

```http
### __requests__/create-user.http
POST /users
Content-Type: application/json
Accept-Language: fr

{ "name": "Alice" }
```

```http
### __expected__/user-created.http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /users/{{uuid#user}}

{ "id": "{{uuid#user}}", "name": "Alice" }
```

- The first line is mandatory: `METHOD /path`, or `HTTP/1.1 <status>` (rule `http-first-line-follows-its-grammar`).
- Only the headers a response file lists are compared (rule `expected-headers-are-a-subset`).
- `{{uuid#user}}` appears twice, so both places must hold the same id.

[HTTP files](../reference/http-files.md) has every rule, and how a body is read by its type.

## The result

| Member                      | What it gives you                                                       |
| --------------------------- | ----------------------------------------------------------------------- |
| `result.response`           | The status, headers and body, compared whole with `toMatch`             |
| `result.status`             | The status code, as a number                                            |
| `result.response.body`      | The JSON value, or the text of a text body; `null` when empty or binary |
| `result.table(name, opts?)` | A database table, compared whole: `await expect(...)`                   |

[Assertions](../reference/assertions.md) has every matcher. The constructor also hands back `docker(containerId)`, to look at a container your request made the app start ([how](../reference/assertions.md#container-subjects-docker-aware-cli)).

### A case, written whole

```typescript
test('the users seeded are the users listed, in the order they were inserted', async () => {
    // Given - two users, from the seed beside the test
    const result = await api.seed(file('./__seeds__/alice-and-bob.sql')).get('/users');

    // Then - the whole response, and the table it read
    expect(result.response).toMatch(`
        HTTP/1.1 200 OK
        content-type: application/json

        {"users": [{"name": "Alice", "email": "alice@example.com"}, {"name": "Bob", "email": "bob@example.com"}]}
    `);
    await expect(result.table('users')).toMatch([
        [1, 'Alice', 'alice@example.com'],
        [2, 'Bob', 'bob@example.com'],
    ]);
});
```

To send a value an earlier response returned, read it from the first result and use it in the next chain. `TEST_UPDATE=1` fills an empty `toMatch('')` with what came back.

### Two databases, one order

When an app writes to several databases, one test can prove that both agree. `match.ref('order')` captures the first id it meets and asks for the same one afterwards:

```typescript
import { file, match } from '@jterrazz/test';
// specs/api/orders/create/analytics.spec.ts: POST /orders, what it writes where
import { describe, expect, test } from 'vitest';

import { api } from '../../api.specification.js';

describe('analytics', () => {
    test('links the analytics event to the created order', async () => {
        // Given - the catalog in the main database, analytics empty
        const result = await api
            .seed(file('./__seeds__/catalog.sql'), { database: 'db' })
            .request(file('./__requests__/new-order.http'));

        // Then - same id on both sides, without ever knowing its value
        await expect(result.table('orders', { database: 'db' })).toMatch([
            [match.ref('order'), 'pending', '{{number}}', '{{iso8601}}'],
        ]);
        await expect(result.table('events', { database: 'analyticsDb' })).toMatch([
            [1, match.ref('order'), 'order_created'],
        ]);
    });
});
```

The response is compared the same way. In `order-created.http`, `{{uuid#order}}` stands in the `Location` header, in the `id` and in the payment's `orderId`, and all three must be equal.

## Route coverage

Line coverage cannot say which routes no test asked for, so the run says it. After the last test it names each route of the app that no request reached:

```text
api routes: all 12 declared routes reached
```

<a id="the-ratchet"></a>

**A route left out fails the run.** `TEST_UPDATE=1` records the current count in `.studio/baseline.json`, under `routes/unreached`. The count then holds in both directions: reach one more route, and the run asks you to record the lower number.

<a id="when-a-run-is-not-judged"></a>

**Only a whole, green run is judged.** When a file failed, or you ran a shard or a few files, it prints `api routes: not judged` and records nothing.

<a id="a-route-taken-on-any-method"></a>

**A route the app takes on any method** is named by hand, with the reason: `test: { methodless: { '/mcp': 'the MCP transport answers GET and POST' } }`. The run compares that list with the app and names each mismatch.

[Route coverage](../reference/route-coverage.md) has what is measured, and each case in full.

### An app that is not Hono

Hono gives the framework two things for free. Any other app needs both from you:

1. **A `request(path, init)` that answers a Fetch `Response`.** Express and Fastify have none. Write a wrapper that starts the app once on a free port and forwards each call with `fetch`, and return it from `server`.
2. **A list of its routes**, as an OpenAPI document in JSON or YAML:

```typescript
// studio.config.ts
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({ kind: 'api', platform: 'node', test: { routes: './openapi.yaml' } });
```

Without the document the run fails, because a measure against no table would read as every route reached. Route coverage has no switch to turn it off.

## Deployed target (`url`)

<a id="the-target"></a>
<a id="setup-connect"></a>
<a id="unreachable-is-a-result"></a>

Point the constructor at an address, and each request crosses the network:

```typescript
// specs/api/deployed.specification.ts
import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

export const { api, cleanup } = await specification.api({
    url: process.env.DEPLOYED_URL ?? 'https://preview.site.example',
});

afterAll(cleanup);
```

- **The target** of a request is a full URL, or a path read from `url`. A redirect is the answer, never followed.
- **`.connect('192.0.2.7:30443')`** opens the socket on another address and keeps the URL's host, to test one machine behind a name.
- **A request that never answers is a result**, not an error: its response is the line `unreachable: timeout`, or `refused`, `dns`, `reset`, `no route`, `tls <CODE>`.

[Deployed API specs](deployed-api-specs.md) is the full guide.

## Pitfalls

- **Expecting an unlisted header to be checked.** A response file compares the headers it lists. To claim that a header is absent, assert it in code.
- **Chaining two actions**, `api.get(...).get(...)`, or counting on data from another test. One chain has one action, and every chain starts from empty databases.
- **Forgetting that `.intercept()` is strict.** After the first one, every outgoing call needs a stub.
- **Writing a long request in a `.post()`.** Past a line or two, a `.http` text or file reads better.
- **Naming a database when there is one, or not naming it when there are two.** See [the `database:` rule](../reference/services.md#the-database-rule).

There is no second mode that runs the app in a container; [ADR-007](https://github.com/jterrazz/package-test/blob/main/docs/decisions/007-compose-mode-leaves-the-package.md) says why it was removed.

## Next

- [Stubs](../reference/stubs.md): decide what the services your app calls reply.
- [Services](../reference/services.md): start a database, a cache or a process.
- [Deployed API specs](deployed-api-specs.md): test the address your users reach.
