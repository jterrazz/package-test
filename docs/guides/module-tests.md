# Module tests

Test one source file through what it exports, with nothing started. It is plain vitest, and the fastest kind there is.

```typescript
import { clock } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { rank } from '../ranking.js';
import { twoPosts } from './ranking.fixtures.js';

describe('rank', () => {
    test('ranks a fresher post above an older one of equal score', () => {
        // Given - two posts of equal score, one written this morning
        using _ = clock.at('2026-03-04T09:30:00Z');

        // Then - the fresher one leads
        expect(rank(twoPosts).map((post) => post.id)).toStrictEqual(['fresh', 'stale']);
    });
});
```

## When to write one

A behaviour your user relies on is tested where they meet it: through the API, the command or the page. Keep a module test for two cases:

- a pure algorithm whose edge cases are cheaper to try at its own level;
- a failure that no test from the outside can provoke.

[Which test earns its place](../concepts/conventions.md#which-test-earns-its-place) explains why. When a test needs a real database, a real program or a real screen, it is [another kind](../start/getting-started.md#which-kind-of-test).

## Where it goes

In the `__tests__/` of the module's folder, and it imports the module one folder up:

```text
src/domain/posts/
├── ranking.ts
└── __tests__/
    ├── ranking.test.ts
    └── ranking.fixtures.ts
```

The suffix decides which project runs the file, and so which rules judge it. The checker holds each mistake, and its message names the fix:

| You wrote                                   | Rule                        | The fix               |
| ------------------------------------------- | --------------------------- | --------------------- |
| A module test outside a `__tests__/`        | `test-in-its-tests-folder`  | Move it there         |
| A `.test.ts` under `specs/<specification>/` | `file-suffix-matches-place` | Rename it `.spec.ts`  |
| Something rendered in a `.test.ts`          | `no-dom-in-module-test`     | Rename it `.test.tsx` |

There is no constructor and no `*.specification.ts`, because nothing starts. The `describe` is titled by the export it tests, here `rank`. `typescript fix` writes that title ([its rule](../reference/linting.md#one-describe-per-file)).

## What the framework adds

Four tools, on top of `test`, `expect` and vitest's own matchers:

| Tool             | What it does                                         | More                                                                   |
| ---------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `mockOf<Port>()` | Replaces an interface you pass in                    | [Doubles](../reference/time-and-doubles.md#doubles)                    |
| `intercept()`    | Says what the network replies                        | [Stubs](../reference/stubs.md#intercept-the-same-double-with-no-chain) |
| `clock`          | Pins the date, or moves the timers                   | [The clock](../reference/time-and-doubles.md#the-clock)                |
| `text()`         | Reads a plain string as the framework reads a stream | [Assertions](../reference/assertions.md#scalars-native-expect)         |

`intercept()` and `clock` change something shared, so `using` gives it back at the end of the test, even when the test fails.

### The network

```typescript
test('reads the feed the gateway publishes', async () => {
    // Given - the feed answers with two posts
    await using _ = await intercept(
        http.get('https://console.test/api/posts'),
        http.json({ posts: [{ id: 'fresh' }, { id: 'stale' }] }),
    );

    // Then - the client hands back what the feed carried
    await expect(fetchPosts()).resolves.toHaveLength(2);
});
```

A module that calls a relative address is browser code, and Node cannot resolve it. Say where it resolves with `intercept(stubs, { origin })`, or test it where it renders.

### Payloads

Write them in TypeScript, in `<file>.fixtures.ts` beside the test, so the compiler checks them. A `.json` file is refused (`no-module-mock`), since nothing checks it.

A helper several folders share goes in the `__tests__/` of the lowest folder above them, named for what it prepares. A `*.fixtures.ts` anywhere else is refused (`test-in-its-tests-folder`).

### A table of cases

```typescript
import { describe, expect, test } from 'vitest';

import { rank } from '../ranking.js';
import { equalAge, equalScore } from './ranking.fixtures.js';

describe('rank', () => {
    test.each([
        { expected: 'fresh', label: 'a fresher post of equal score', posts: equalScore },
        { expected: 'high', label: 'a higher score of equal age', posts: equalAge },
    ])(
        // Given - $label
        // Then - it leads the ranking
        'ranks $label first',
        ({ expected, posts }) => {
            expect(rank(posts)[0]?.id).toBe(expected);
        },
    );
});
```

Write the `// Given -` and `// Then -` markers once, before the title. The linter reads them there (`given-and-then-markers-present`).

## What is allowed

| Do                                                                               | Not                                                                             | Rule                                                                  |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Pass a `mockOf<Port>()`, a `vi.fn<Fn>()`, or `vi.spyOn` on an object you pass in | `vi.mock`, `vi.doMock`, a `__mocks__/` folder                                   | `no-module-mock`                                                      |
| `await using _ = await intercept(...)`                                           | `vi.stubGlobal('fetch')`, `msw/node`, `nock`                                    | `no-vitest-time-or-global-stub`, `no-second-test-runtime`             |
| `using _ = clock.at(...)`, `clock.run()`, `clock.advance(ms)`                    | `vi.useFakeTimers`, `vi.setSystemTime`                                          | `no-vitest-time-or-global-stub`                                       |
| A date and an id you wrote                                                       | `Date.now()`, `new Date()`, `Math.random()`, `randomUUID()` in what is expected | `no-sampled-value-in-expectation`, `no-sampled-value-in-test`         |
| `vi.stubEnv('X', 'y')`, which restores itself                                    | `process.env.X = ...`                                                           | `no-raw-env-write`                                                    |
| One `describe`, with every test inside                                           | A nested or a second `describe`                                                 | `one-describe-per-file`, `one-describe-level`                         |
| Build the Given in the test                                                      | Build it in `beforeEach` or `beforeAll`                                         | `given-in-the-test`                                                   |
| `toStrictEqual` against a value                                                  | `toMatchSnapshot`                                                               | `no-vitest-snapshot`                                                  |
| Test the DOM in a `.test.tsx`                                                    | `document`, `window`, `navigator`, `happy-dom`, `react-dom/server`              | `no-dom-in-module-test`, `no-simulated-dom`, `no-second-test-runtime` |

One exception exists for `vi.mock`: a module on your `modules` allow-list, written `{ module, reason }`.

**No expected file.** A module whose answer is long enough for a file is an [integration spec](integration-specs.md#the-golden-half-a-pure-module-no-services-at-all). No rule checks this one. When a `__tests__/` does hold `__expected__/` or `__fixtures__/`, they are judged as in `specs/`: a short value that one test reads belongs in the test (`ground-shared-or-inline`), and a file nobody names is refused (`no-unused-ground`).

## Pitfalls

- **Using `vi.mock` to avoid passing a dependency in.** Every importer of that module then gets the double. Pass the port, and double the port.
- **Hiding the Given in `beforeEach`.** Nobody reads it there, so nobody maintains it.
- **Nesting `describe`.** It shows a structure the file does not have.

## Next

- [Time and doubles](../reference/time-and-doubles.md): when a double is the right tool, and how to move time.
- [Integration specs](integration-specs.md): the same module, against a real database.
