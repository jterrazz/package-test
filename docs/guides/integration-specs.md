# Integration specs (`specification.integration`)

Call one of your functions against the real database, cache or process it depends on. Or compare what a function returns with an expected file.

```typescript
// specs/integration/integration.specification.ts
import { specification } from '@jterrazz/test';
import { postgres } from '@jterrazz/test/services';
import { afterAll } from 'vitest';

export const { cleanup, integration } = await specification.integration({
    services: { db: postgres() },
});

afterAll(cleanup);
```

```typescript
// specs/integration/orders/orders.spec.ts
import { file } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { listOrders } from '../../../src/orders/orders.js';
import { integration } from '../integration.specification.js';

describe('orders', () => {
    test('reads the orders the day left behind', async () => {
        // Given - two orders in the real database, from the seed beside the test
        const result = await integration
            .seed(file('./__seeds__/two-orders.sql'))
            .call(async ({ db }) => await listOrders(db.connectionString));

        // Then - the module answered with both, compared whole
        expect(result.value).toMatch([
            { id: 1, reference: 'ORD-1', total: 42 },
            { id: 2, reference: 'ORD-2', total: 108 },
        ]);
    });
});
```

## What it specifies

One question: given these real services, what does this function return, throw, or leave in the database? Two kinds of subject belong here:

- **a module on a real service**, such as a repository on Postgres or a cache client on Redis;
- **a module whose answer is long**, such as a renderer, a parser or a formatter.

What answers HTTP, runs as a command or draws a screen has [its own kind](../start/getting-started.md#which-kind-of-test). A module that needs neither a service nor a file is a [module test](module-tests.md). [ADR-004](https://github.com/jterrazz/package-test/blob/main/docs/decisions/004-a-module-against-real-services-or-a-golden-is-the-integration-specification.md) says why this is a kind of its own.

## The constructor

| Option     | What it does                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `services` | What to start: `postgres()`, `redis()`, `sqlite()`, `process()`. Leave it out when only a file is compared |
| `root`     | Where the project is, when the search is not enough (rule `no-redundant-root`)                             |

It hands back `{ integration, cleanup }`. Keep those names (rule `no-runner-alias`), and pass `cleanup` to `afterAll` (rule `cleanup-passed-to-after-all`).

## The chain

| Setup                                 | What it does                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.seed(file('./__seeds__/rows.sql'))` | Runs that file before the call; `{ database }` picks one of several                      |
| `.intercept(stubs)`                   | Says what the network replies ([Stubs](../reference/stubs.md))                           |
| `.clock('2026-03-04T09:30:00Z')`      | Pins the date the module reads ([The clock](../reference/time-and-doubles.md#the-clock)) |
| `integration.with({ clock })`         | Shares an instant [across a file](../concepts/conventions.md#what-a-file-shares)         |

`.call(subject)` runs your function. It receives the services once they have started, so the module gets a real address and never a double:

```typescript
const result = await integration.call(async ({ db }) => await listOrders(db.connectionString));
```

Every chain starts with the databases reset. So a test is one call, and depends on no other (rules `one-terminal-action-per-chain`, `sequence-expressed-by-seeding`). A stub marked `required` is checked when that call ends.

## The result

| Member           | What it gives you                              |
| ---------------- | ---------------------------------------------- |
| `result.value`   | What the function returned                     |
| `result.error`   | What it threw, as text; empty when it returned |
| `result.table()` | A table of a declared database                 |

Compare each whole (rule `result-compared-whole`), with a value written in the test or with a file several tests share. [Tokens](../reference/tokens.md) stand for what changes at each run, and `TEST_UPDATE=1` writes the value for you.

### Test a refusal

Read `result.error`. No `try` and no `catch`:

```typescript
test('refuses an order that is not one', async () => {
    // Given - the module asked to record an order worth nothing
    const result = await integration.call(
        async ({ db }) => await placeOrder(db.connectionString, { reference: 'ORD-4', total: 0 }),
    );

    // Then - what it threw is the reading, and nothing was written
    expect(result.error).toMatch('an order of 0 is not an order: reference ORD-4');
    await expect(result.table('orders')).toBeEmpty();
});
```

A `try` around the call would pass when nothing is thrown. Here, `expect(result.error.text).toBe('')` says "and it did not refuse".

A call to the network that no stub declared is different. It fails the test instead of becoming `result.error`, because the mistake is the test's (rule `network-strict-after-first-stub`).

### What `result.value` can hold

**A string is read as text, and anything else as JSON.** When your function may return either, the type is a union, and you narrow it. To read one field beside the whole comparison, use `result.value.value.ok` for JSON and `result.value.text` for text.

**Only JSON crosses.** A `Map` or a `Set` arrives as `{}`, and a `Date` as a string, although the type still says otherwise. Turn it into plain data inside the call, where a reader sees it:

```typescript
// the Map is projected where the spec can see it, not silently at the seam
const result = await integration.call(async () => Object.fromEntries(await loadIndex()));
```

## The golden half: a pure module, no services at all

Leave every option out. Nothing starts:

```typescript
export const { cleanup, integration } = await specification.integration();
```

One table then covers many expected files:

```typescript
test.each(CASES)('renders $name', async ({ name, input }) => {
    // Given - one case of the table
    const result = await integration.call(() => render(input));

    // Then - the golden for that case
    expect(result.value).toMatch(file(`./__expected__/${name}.json`));
    expect(result.error.text).toBe('');
});
```

The checker understands the file name built from `name`, so it does not report those files as unused (`no-unused-ground`).

## Where the files go

```text
specs/integration/
├── integration.specification.ts
├── pure.specification.ts
└── orders/
    ├── orders.spec.ts
    ├── __seeds__/two-orders.sql
    └── __expected__/
```

`pure.specification.ts` is a second runner, with no service. A file in `__expected__/` is one several tests share; a value one test reads is written in it (rule `ground-shared-or-inline`).

The folder creates the vitest project, so `studio.config.ts` says nothing about it. State only what differs, with its reason, for example specs that need the internet:

```typescript
const integration = {
    exclude: process.env.E2E_NETWORK ? [] : ['specs/integration/network/**'],
    reason: 'the network specs reach the internet, which a run turns on with E2E_NETWORK',
};
```

That object goes under `test.projects.integration`.

## Pitfalls

- **Placing here a test that was hard to place.** With no service and no expected file, it is a module test.
- **Expecting an id or a date that changes.** Use a token, such as `{{int}}` or `{{iso8601}}`, or pin the date with `.clock()` (rule `no-volatile-literal`).
- **Using `mockOf()` inside `.call()`.** You then started a container for nothing.

## Next

- [Services](../reference/services.md): every database, and how each is prepared.
- [Assertions](../reference/assertions.md): what each result can be compared with.
- [Module tests](module-tests.md): the faster kind, when nothing real is needed.
