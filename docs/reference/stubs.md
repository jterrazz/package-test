# Stubs

Say what the network replies to the code you test. A stub is a request to recognise and the reply to give, and it works the same in every kind of test that reaches the network.

```typescript
import { defineStub, http } from '@jterrazz/test/stubs';

export default defineStub({
    request: http.get('/articles/{{uuid}}'),
    response: http.json({ id: 'a-1', title: 'The library opens on Sundays' }),
});
```

A stub says what a provider replies. Nothing compares it with the real provider, so it proves how your code reacts and not that the provider still answers so.

## `defineStub`

| Field       | What it says                                                                        |
| ----------- | ----------------------------------------------------------------------------------- |
| `request`   | Which outgoing request: `http.*`, `openai.*`, `anthropic.*`                         |
| `response`  | The reply, or a function of the request that returns one                            |
| `times?`    | How many times it may answer. Without it, there is no limit                         |
| `required?` | The test fails unless the request was made: at least once, or exactly `times` times |

The request above is a path, so it matches on any host. A full address, `'https://news.example/articles/{{uuid}}'`, matches that host alone.

### Selection

**The first stub in the list that matches, and still has answers left, wins.** A stub matches when all of these hold:

- the method is the same, or the stub takes any (`'*'`);
- the address matches;
- the query parameters and headers it names are there;
- the headers it excludes are not;
- its body filter, if any, accepts the body.

A sequence is therefore a limited stub in front of an unlimited one:

```typescript
import { defineStubs, http } from '@jterrazz/test/stubs';

// A retry sequence: three failures, then an unlimited tail.
export default defineStubs(
    { request: http.get('/quote'), response: http.error(500), times: 3 },
    { request: http.get('/quote'), response: http.json({ quote: 'recovered' }) },
);
```

### `times` and `required`: saying what you mean

`times` counts calls without a spy. Above, the test proves that the app tries again after exactly three failures.

`required: true` fails the test when nobody made the request. Without it, a stub that was never used goes unnoticed, and what it was meant to prove never ran:

```typescript
import { defineStub, http } from '@jterrazz/test/stubs';

// If the screen never asks for the 1M range, the spec fails, instead of
// passing green on a chart that silently rendered the default range.
export default defineStub({
    request: http.get('/indicators', { query: { range: '1M' } }),
    required: true,
    response: http.json({ points: [] }),
});
```

### `never`: a call that must not happen

```typescript
import { http } from '@jterrazz/test/stubs';
import { describe, expect, test } from 'vitest';

import { api } from '../api.specification.js';

describe('preview', () => {
    test('a preview never places the order', async () => {
        // Given - the shop's order endpoint declared never requested
        const result = await api
            .intercept(http.never(http.post('https://shop.test/orders')))
            .post('/orders/preview', { items: ['book'] });

        // Then - the preview answered without reaching the shop
        expect(result.response).toMatch(`
            HTTP/1.1 200 OK
            content-type: application/json

            {
                "items": ["book"],
                "placed": false
            }
        `);
    });
});
```

`http.never(request)` is `required` with `times: 0`. If your code makes that request, the test fails and names the route and every call that reached it.

- **It always wins.** It takes the first request it matches, whatever stub follows on the same route.
- **Your code receives a `418`**, a status that no client retries.
- **It differs from [`http.unreachable()`](#response-builders)**, which says that the call was made and failed.
- `openai.never(request)` and `anthropic.never(request)` are the same, for a file in their folder.

## Using them: `.intercept()`

| Form                            | Use it for                                         |
| ------------------------------- | -------------------------------------------------- |
| `.intercept(stubs)`             | The world of a feature: one import. The usual case |
| `.intercept(stub)`, `([a, b])`  | One stub, or a list                                |
| `.intercept(request, response)` | A single reply that deserves no name               |

```typescript
import { http } from '@jterrazz/test/stubs';
import { describe, expect, test } from 'vitest';

import { api } from '../api.specification.js';
import { newsroom } from './__setup__/stubs/newsroom.stubs.js';

describe('report', () => {
    test('serves the declared world', async () => {
        // Given - a one-off inline pair alongside the feature's world
        const result = await api
            .intercept(newsroom)
            .intercept(http.any(/analytics\.example/), http.json({ ok: true }))
            .get('/report');

        // Then - the report rendered
        expect(result.status).toBe(200);
    });
});
```

Several `.intercept()` calls add up, in order. Stubs belong to one chain, and the next one starts with none.

## Strict by construction

**From its first stub, a chain refuses any request you did not declare.** The test fails and says which one:

```text
found: an unmatched outgoing request, POST https://api.openai.com/v1/chat/completions; declared:
  - POST https://api.openai.com/v1/chat/completions (exhausted after 1)
why: From its first stub, a chain’s network is strict: every outgoing request matches a declared stub.
fix: declare a stub for POST https://api.openai.com/v1/chat/completions, or raise the `times` of the one it exhausted
read: docs/reference/linting.md#network-strict-after-first-stub
```

At the end of the action, `required` and `never` stubs are checked as well. Everything that went wrong is reported together.

**With no stub, the network is not guarded.** A component is the exception: its page is strict even then ([Component specs](../guides/component-specs.md#the-chain)).

### `required` is verified per terminal action

Stubs belong to one action, such as one `.get()`. A second action starts afresh, and a `required` stub is checked when its own action ends. To hold one across two actions, write two chains.

## Request builders

### `http.*`: any URL

```typescript
import { http } from '@jterrazz/test/stubs';

http.get('https://rates.example.com/v1/latest');
http.get('/articles/{{uuid}}'); // path form: any origin, structural segment
http.post('https://api.shoply.dev/orders', {
    body: { user: { role: 'admin' } },
    headers: { 'x-tenant': 'acme' },
    query: { lang: 'en' },
});
http.get('/me', { without: { headers: ['authorization'] } }); // fires only for an anonymous request
```

`http.get`, `post`, `put`, `patch`, `delete` and `any` take an address and a filter. A `{{token}}` in a path matches by its shape ([Tokens](tokens.md)).

| Filter             | Matches when                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `body`             | An object: the body contains it, and its values may be `match.*`. A string: the body contains it. A RegExp: it tests the raw text |
| `headers`, `query` | The request has at least these. A string is exact, a RegExp is tested. Header names ignore case                                   |
| `without.headers`  | None of these headers is there, with any value                                                                                    |

A header in both `headers` and `without.headers` is refused. In a page, a stub sees the headers your code set, and not those the browser adds later, such as `cookie`.

### `openai.*` / `anthropic.*`

| Builder                             | API              | Filters                                           |
| ----------------------------------- | ---------------- | ------------------------------------------------- |
| `openai.chat(filter?, url?)`        | Chat Completions | `model`, `system`, `user`, `tools`, `temperature` |
| `openai.responses(filter?, url?)`   | Responses        | `model`, `system`, `user`, `tools`                |
| `anthropic.messages(filter?, url?)` | Messages         | `model`, `system`, `user`, `tools`                |

`url` replaces the address, for a gateway of your own.

### Matching: strings are EXACT

A string in a provider filter must be equal, whole. To match less, say so with a RegExp or `match.includes(...)`:

```typescript
import { match } from '@jterrazz/test';
import { defineStub, openai } from '@jterrazz/test/stubs';

// Exact: the app's own builder produces the prompt, so it cannot drift.
const PROMPT = 'Classify the article into one of: TECH, POLITICS, SPORT.';

export default defineStub({
    request: openai.chat({ user: PROMPT }),
    response: openai.reply({ category: 'TECH' }),
});

// Looser, on purpose: per-run data makes an exact prompt impractical.
export const byPrefix = defineStub({
    request: openai.chat({ user: match.includes('Classify the article') }),
    response: openai.reply({ category: 'TECH' }),
});
```

The reason: two prompts that begin alike would both match the first stub, and the test would pass on the wrong reply. `match.includes` and `match.regex` exist in code only, and not as tokens in a file.

## Response builders

| Response                                          | What your code receives                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| `http.json(body, init?)`                          | JSON; `init` is `{ status?, headers?, delay? }`                           |
| `http.text(body, init?)`                          | `text/plain`                                                              |
| `http.error(status, body?)`                       | An error status, with JSON if you give some                               |
| `http.empty(status = 204)`                        | No body                                                                   |
| `http.stream(chunks, init?)`                      | A body in pieces; `init` is `{ contentType?, delay?, status?, headers? }` |
| `http.sse(events, init?)`                         | Server-sent events, one piece per event                                   |
| `http.unreachable()`                              | Nothing: the connection fails, and `fetch` rejects                        |
| `openai.reply(data)`                              | `data`, wrapped as a Chat Completions answer                              |
| `anthropic.reply(data)`                           | `data`, an object or text, wrapped as a Messages answer                   |
| `openai.error(status)`, `anthropic.error(status)` | The provider's error, for example `429`                                   |
| `openai.timeout()`, `anthropic.timeout()`         | No answer within your code's own limit                                    |
| `openai.malformed(text)`                          | A 200 whose answer is `text`, for a payload you cannot parse              |
| `openai.stream(pieces, init?)`                    | The answer in pieces, as the provider streams it                          |
| `anthropic.stream(pieces, init?)`                 | The same, as Messages events                                              |

You state the business data, `{ category: 'TECH' }`, and the builder writes the provider's format around it.

**`http.unreachable()` tests your other error message.** "The server said no" is a status. "Nothing answered" is not, and it is what a caller meets when the service is down.

### Streamed replies

For code that reads a reply as it arrives, state the pieces and their order:

```typescript
import { http, intercept } from '@jterrazz/test/stubs';
import { describe, expect, test } from 'vitest';

describe('streamed reply', () => {
    test('renders a streamed reply as its pieces land', async () => {
        // Given - a provider answering in three pieces, ten milliseconds apart
        await using _ = await intercept(
            http.get('https://tokens.test/stream'),
            http.stream(['Hel', 'lo, ', 'world'], { contentType: 'text/plain', delay: 10 }),
        );

        // Then - the reader sees them in that order
        const response = await fetch('https://tokens.test/stream');
        await expect(response.text()).resolves.toBe('Hello, world');
    });
});
```

`http.sse(events)` writes each event as an `EventSource` reads it:

| Field   | Becomes                                                       |
| ------- | ------------------------------------------------------------- |
| `data`  | The `data:` lines: an object as JSON, a string as it is       |
| `event` | The event's name; without it, the client sees `message`       |
| `id`    | What the client sends back as `Last-Event-ID` on reconnection |
| `retry` | The delay before reconnecting, in milliseconds                |

**A provider's stream is that provider's stub.** Each piece becomes one delta:

| Builder                                       | Sends                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `openai.stream(pieces)`                       | `chat.completion.chunk` events: the role, the deltas, the finish, then `data: [DONE]`       |
| `openai.stream(pieces, { api: 'responses' })` | Named, numbered events: a `response.output_text.delta` per piece, `response.completed` last |
| `anthropic.stream(pieces)`                    | `message_start`, a text block, a `ping`, a `text_delta` per piece, `message_stop` last      |

```typescript
// specs/api/assistant/__setup__/stubs/openai/greeting.ts
import { defineStub, openai } from '@jterrazz/test/stubs';

export default defineStub({
    request: openai.chat({ user: 'Say hello' }),
    response: openai.stream(['Hel', 'lo, ', 'world']),
});
```

Both take `delay`, the milliseconds between two events. `openai.stream` also takes `usage: { promptTokens, completionTokens }`: a chunk before `[DONE]` in Chat Completions, or part of the completed response in Responses.

### Dynamic responses

```typescript
import { defineStub, http } from '@jterrazz/test/stubs';

export default defineStub({
    request: http.post('https://gateway.shoply.dev/v1/echo'),
    response: (request) => http.json({ received: request.body }),
});
```

The function runs for each request. It receives `{ body, headers, url }` (a `MatchableRequest`), with a JSON body already parsed. Prefer a fixed reply when you know it.

## `defineStubs`: it's stubs all the way down

A test imports one thing: the world its feature lives in. `defineStubs` joins stubs, lists and other sets, in order:

```typescript
import { defineStubs, http } from '@jterrazz/test/stubs';

const events = defineStubs({
    request: http.get('/events'),
    response: http.json({ items: [] }),
});

// A composite extends a composite: same function, all the way down.
export default defineStubs(events, {
    request: http.get('/articles/{{uuid}}'),
    response: http.json({ id: 'a-1' }),
});
```

### `.with()`: replacement by route, then prepend

`.with(...)` makes a variant, and leaves the original as it was:

```typescript
import { defineStub, defineStubs, http } from '@jterrazz/test/stubs';

const newsroom = defineStubs(
    { request: http.get('/events'), response: http.json({ items: [] }) },
    { request: http.get('/articles/{{uuid}}'), response: http.json({ id: 'a-1' }) },
);

export default newsroom;

// A scenario: one article is gone, the rest of the world is unchanged.
export const withArticleGone = (id: string) =>
    newsroom.with(
        defineStub({
            request: http.get(`/articles/${id}`),
            response: http.error(410, { error: 'gone' }),
        }),
    );
```

1. **A stub on the same route is removed.** Same route means same method and same address pattern, as written. Filters do not count. So replacing `GET /me` for a visitor without a session also removes the one for a signed-in user: state both when you need both.
2. **The new stubs go first.** `/articles/gone-1` is not the same route as `/articles/{{uuid}}`, so both stay. The precise one is tried first, and every other article still answers 200.

## The facade pattern

Tests import a file named for the world it describes. The single stubs stay behind it:

```text
specs/<specification>/<feature>/
├── <feature>.spec.ts
├── __fixtures__/
│   └── events.json
└── __setup__/stubs/
    ├── newsroom.stubs.ts
    ├── http/
    │   ├── events.ts
    │   └── article-gone.ts
    └── openai/
        ├── classify-article.ts
        └── classify-article.request.ts
```

`newsroom.stubs.ts` is the public file, and it names each scenario:

```typescript
// __setup__/stubs/newsroom.stubs.ts: the facade a test imports
import { defineStubs } from '@jterrazz/test/stubs';

import articleGone from './http/article-gone.js';
import events from './http/events.js';

export const newsroom = defineStubs(events);

export const withArticleGone = (id: string) => newsroom.with(articleGone(id));
```

A single stub reads its data from `__fixtures__/`:

```typescript
// __setup__/stubs/http/events.ts: a unit, serving its payload from __fixtures__/
import { defineStub, http } from '@jterrazz/test/stubs';

import payload from '../../../__fixtures__/events.json' with { type: 'json' };

export default defineStub({
    request: http.get('/events'),
    response: http.json(payload),
});
```

Three rules hold this shape: [`stubs-root-holds-facades-and-kinds`](linting.md#stubs-root-holds-facades-and-kinds), [`stubs-imported-through-facade`](linting.md#stubs-imported-through-facade) and [`stub-data-has-a-builder`](linting.md#stub-data-has-a-builder).

Keep the service's contract independent of the application. A stub that calls the application's prompt builder will accept a missing input as soon as the builder drops it. Match the task and the facts the service must receive instead. Give distinct facts distinct replies when a reader must tell them apart. The [import rule](linting.md#stub-independent-of-production) allows a type from the product. Runtime values belong in the test's own fixtures.

**The root of `stubs/`** holds only `*.stubs.ts` files, and one folder per kind of stub: `http`, `openai`, `anthropic`. The folder says the kind, so a file name is a business name.

**A `*.stubs.ts` file** exports the world and its scenarios by name. One that exports nothing is refused. It needs no default export. If it has one, that is a `defineStubs(...)`, a scenario of a neighbour (`export default pipeline({ ingestion: 'ai-facts' })`), or a call to a builder it declares to return `Stubs`.

**A single stub** is `<kind>/<name>.ts`. Its default export is a `defineStub(...)`, or a function that returns one. It uses its own folder's builder only, so an `openai/` file never replies with `http.error(...)`.

**Large data** is a file in `__fixtures__/` when it is served, and a `.request.ts` beside the stub when it is matched. The name before the first dot pairs the two, and a `.request.ts` alone is refused. Two stubs that share data import the same file.

**A stub may import your app's source.** Prefer the real function that builds a prompt over a copy of its text: a change then shows as a type error or a clear diff.

The `stubs/` folder sits in the `__setup__/` of the lowest folder its users share ([where files go](../concepts/conventions.md#the-naming-recap)).

## `intercept()`: the same double, with no chain

A module test has no chain, and its code may still use the network:

```typescript
import { http, intercept } from '@jterrazz/test/stubs';
import { describe, expect, test } from 'vitest';

describe('rate provider', () => {
    test('reads the rate off the provider', async () => {
        // Given - the one call this module makes, declared for the block
        await using _ = await intercept(
            http.get('https://rates.test/eur'),
            http.json({ rate: 1.07 }),
        );

        // Then - the module answers with what the provider replied
        const response = await fetch('https://rates.test/eur');
        await expect(response.json()).resolves.toStrictEqual({ rate: 1.07 });
    });
});
```

It takes the same three forms, and works in Node and in a page. It is as strict as a chain, and gives the network back when the test ends.

**Both `await` are needed.** The inner one waits until the double is listening. Without it, the code does not compile, so you cannot forget it.

**The refusal comes at the end of the block**, and not where the call was made. Code that catches its own network errors would otherwise hide it, and the test would pass on a call nobody declared.

To share a world between tests, write an `async` function that awaits what it returns:

```typescript
async function rateProvider() {
    return await intercept(http.get('https://rates.test/eur'), http.json({ rate: 1.07 }));
}

// In each test: await using _ = await rateProvider();
```

The linter asks for both words (`typescript/promise-function-async`, `typescript/return-await`).

### Code that calls a relative address

`fetch('/api/posts')` fails in Node, which has no page to start from. Give it one for the block:

```typescript
await using _ = await intercept(posts, { origin: 'http://console.test' });
```

A stub written as a path ignores that origin, and one with a full address compares it.

### What it refuses

- **An empty list.** It would guard nothing. To say "this makes no call", declare each possible call with [`http.never()`](#never-a-call-that-must-not-happen).
- **A request that `fetch` itself refuses**, in Node: an empty or forbidden method, a `GET` with a body, an invalid header. Your code gets the same `TypeError` as in production.
- **A method in lower case, such as `patch`**, in Node. `fetch` sends it as written, and msw would let it through to the real network. So your code gets a `501` and the test fails, even with a `PATCH` stub. In a page, a `PATCH` stub answers it.

A body your code cancels settles at once, whether a stub or a real server answered. The proofs are in `specs/integration/intercept/` and `specs/api/intercept/body-cancel.spec.ts`.

**In a `.test.tsx`, declare a component's network on the chain**: `component.intercept(stubs).render(...)`. The render installs its own stubs last, so an `intercept()` around it answers nothing.

These uses replace `vi.stubGlobal('fetch')` and `msw/node`, which the rules `no-second-test-runtime` and `no-redundant-test-dependency` refuse.

## Three deliveries, one queue

You never choose this. It follows from where the code you test runs:

| Kind                                                  | What answers                                                          |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| `api`, `job`, `integration`, a module's `intercept()` | msw, in the test's process                                            |
| `component`                                           | msw, in the page's service worker                                     |
| `website`, `mobile`                                   | A local server ([the stub backend](website-runs.md#the-stub-backend)) |

All three choose a stub the same way, so it behaves the same everywhere.

## Which format for what

| Format  | Holds                                                                            |
| ------- | -------------------------------------------------------------------------------- |
| A `.ts` | What a stub does: it matches, counts and composes                                |
| `.json` | Data a stub serves                                                               |
| `.http` | A request to your own API, or its answer, in `__requests__/` and `__expected__/` |

There is no other mock format.

## Pitfalls

- **Importing a single stub from a test.** Add a named scenario to the `*.stubs.ts` file instead (`stubs-imported-through-facade`).
- **Copying a long prompt into a stub.** It ages at once. Import the function that builds it, or match its beginning.
- **Expecting part of a prompt to match.** Provider strings are exact. A near miss is usually a space or a template.
- **Writing a count as a loop of `.intercept()`.** `times: 8` shows the number you mean.
- **Expecting the more precise stub to win.** Order decides. `.with()` puts yours first; elsewhere, do it yourself.
