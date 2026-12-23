# Time and doubles

Pin the date your code reads with `clock`, and replace a dependency you pass in with `mockOf()`. This page also says when a replacement is the right tool.

## The clock

```typescript
import { clock } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

function issueReceipt(total: number): { issuedAt: string; total: number } {
    return { issuedAt: new Date().toISOString(), total };
}

describe('issueReceipt', () => {
    test('stamps the moment the receipt was issued', () => {
        // Given - the calendar pinned for this scope
        using _ = clock.at('2026-03-04T09:30:00Z');

        // Then - the stamp is the stated instant
        expect(issueReceipt(42)).toEqual({ issuedAt: '2026-03-04T09:30:00.000Z', total: 42 });
    });
});
```

A value that changes at each run never goes into what you expect: `Date.now()`, `new Date()`, `Math.random()`, `randomUUID()` (rule `no-sampled-value-in-expectation`). Here the date is one you wrote.

| Form                | What it pins            | Use it for                                      |
| ------------------- | ----------------------- | ----------------------------------------------- |
| `clock.at(iso)`     | The date                | Code that reads the time: a stamp, an expiry    |
| `clock.run(iso?)`   | The date and the timers | Code that waits: a retry, a delay, a poll       |
| `clock.advance(ms)` | Nothing; it moves time  | Under `run()`, it fires every timer that is due |

**`at()` leaves timers alone**, so promises and renders keep working. **`run()` holds them** until `await clock.advance(ms)`. That is how you prove a five-second retry without waiting five seconds, and without the sleep that rule `no-sleep` refuses.

**`using` gives the real clock back** at the end of the test, even when it fails. `vi.useFakeTimers()` and `vi.setSystemTime()` need a cleanup that someone will forget, so rule `no-vitest-time-or-global-stub` refuses them.

**One clock per test.** A second one inside the first is refused. So are `clock.advance()` with no clock, and a date that `Date` cannot read. Write it in ISO form, `'2026-03-04T09:30:00Z'`.

**To prove that a timer was cleared**, call `vi.getTimerCount()` after `clock.run()`, and expect zero.

A suite you are moving over may hold the clock by hand for a while:

```typescript
let pinned: Disposable;
beforeEach(() => {
    pinned = clock.at('2026-03-04T09:30:00Z');
});
afterEach(() => {
    pinned[Symbol.dispose]();
});
```

Then put `using _ = clock.at(...)` in each test, where a reader sees the date.

### Under `bun test`

A project [run by `bun test`](../start/set-up-a-project.md#a-project-run-by-bun-test) writes the same `clock`, imported from the same place. It works as it does under Vitest, except when one advance covers two waits.

Take a retry that waits one second, tries, then waits one second more. Under Vitest, `await clock.advance(2000)` always fires both waits. Under Bun it may fire only the first, because the second wait does not exist yet when Bun moves the time. So advance once per wait, which works under both:

```typescript
await clock.advance(1000);
await clock.advance(1000);
```

### `.clock()` on a chain

A chain takes the same date for its own action:

| On                          | What it pins                                                                                             |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| `api`, `job`, `integration` | The date your code reads, since it runs in the test's process                                            |
| `component`                 | The page's date only; React needs its timers                                                             |
| `website`                   | The page's date, before its first script. A `.fetch()` opens no page, and refuses it                     |
| `cli`                       | Nothing: your program is another process. Give it a date through its own variables, or use `{{iso8601}}` |

To share a date between the tests of a file, use a view: `const morning = api.with({ clock: '2026-03-04T09:30:00Z' })` ([What a file shares](../concepts/conventions.md#what-a-file-shares)). A chain whose clock is refused also releases its stubs.

## Doubles

A double stands in for something real. Each one you add is a part your test no longer proves.

### The doubles ladder

Take the first of these that fits:

1. **The real thing**, in the test's process: a pure module, a Hono app, a component in a real browser.
2. **A declared service**: `sqlite()`, `postgres()`, `redis()`, `process()` ([Services](services.md)). It is real, and reset before every chain.
3. **A stub** for the network ([Stubs](stubs.md)). A request you did not declare fails the test.
4. **A typed double**: `mockOf<Port>()` for an interface you pass in, `vi.fn<Fn>()` for a function. A test that checks only its own doubles proves nothing.

There is no fifth ([ADR-005](https://github.com/jterrazz/package-test/blob/main/docs/decisions/005-the-doubles-ladder-is-closed.md)). In place of the others:

| Instead of                                       | Use                                             |
| ------------------------------------------------ | ----------------------------------------------- |
| `vi.stubGlobal('fetch')`, `msw`, `nock`, `sinon` | `intercept()` or `.intercept()`, a stub         |
| `vi.useFakeTimers()`, `vi.setSystemTime()`       | `clock`                                         |
| `toMatchSnapshot()`                              | a golden, `toMatch(file('./__expected__/...'))` |
| `vi.mock()` of your own module                   | inject the port, and double it                  |

One exception exists, for a native module you cannot pass in. Allow it by name, with a reason, in the options of `no-module-mock` ([Deviating from a rule](linting.md#deviating-from-a-rule)).

### `mockOf()`

```typescript
import { mockOf } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

type PaymentGateway = { charge(amount: number): Promise<string> };

async function checkout(gateway: PaymentGateway, total: number): Promise<string> {
    return `receipt for ${await gateway.charge(total)}`;
}

describe('checkout', () => {
    test('charges the gateway once for the order total', async () => {
        // Given - a gateway that accepts every charge
        const gateway = mockOf<PaymentGateway>();
        gateway.charge.mockResolvedValue('ch_1');

        // Then - the receipt names the charge, and the gateway was asked for the total
        await expect(checkout(gateway, 42)).resolves.toBe('receipt for ch_1');
        expect(gateway.charge).toHaveBeenCalledWith(42);
    });
});
```

Only a [module test](../guides/module-tests.md) uses it, because only there does the test build what the module receives.

**It is deep.** A member you did not prepare returns another double, at any depth. `mockOf<Port>({ deep: false })` stops at the first level.

**Always name the type.** `mockOf()` alone answers for `object`, and the error then shows far from its cause.

A class that implements an interface, and that a runner gives to the whole app, is another thing. It goes in `__setup__/<port>.adapter.ts` ([where files go](../concepts/conventions.md#the-naming-recap)).

Under `bun test`, `mockOf()` refuses to run: the library it is built on fails there on a nested member. Replace each function your code calls with the global `vi.fn()`.

### A rejection the subject must handle

To test that your code handles a failure, use a function that throws when it is called: `async () => { throw error; }`.

`vi.fn().mockRejectedValue(error)` does not prove it. The rejected promise exists before your code can handle it, so the test passes either way. To let an `unhandledRejection` appear before you check, wait one turn: `await new Promise((resolve) => setImmediate(resolve))`.

## Pitfalls

- **Sleeping to let time pass.** It really waits, and hides the number you mean. `clock.advance(5000)` states it.
- **Using `vi.mock()` to avoid passing a dependency.** Every importer of that module gets the double.
- **Using a double in an integration spec.** That kind exists to meet the real thing.
