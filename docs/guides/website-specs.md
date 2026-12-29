# Website specs (`specification.website`)

Open a page of your site in a real browser, use it like a visitor, and compare what it shows. Or send one plain HTTP request, to check a redirect or a `robots.txt`. The framework starts the site, or meets one already running.

```typescript
test('subscribes through the form and captures the final state', async () => {
    // Given - a visitor on the homepage
    const result = await website.visit('/', async (visitor) => {
        // When - they fill the form and subscribe
        await visitor.fill(field('Email'), 'visitor@site.test');
        await visitor.click(button('Subscribe'));
        await visitor.see(content('Thanks for subscribing'));
    });

    // Then - the capture reflects the page after the interaction
    expect(result.content.text).toContain('Thanks for subscribing');
    expect(result.errors.text).toBe('');
});
```

## What it specifies

One question: given this backend and this visitor, what does the site show, and what does it report to the console?

The subject is the whole served site, met at an address. One component inside a page is a [component spec](component-specs.md). A loader or a route module is a [module test](module-tests.md). An address that answers JSON is an [API spec](api-specs.md), with no browser.

## The constructor

```typescript
// specs/website/website.specification.ts
import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

export const { cleanup, website } = await specification.website({
    server: { command: 'npm run start', ready: '/' },
});

afterAll(cleanup);
```

`command` starts the site the way production does: `npm run start`, `next start`, `astro preview`. It must read its port from `PORT`. `ready` is a path that answers once the site is up.

To meet a site that already runs, give its address instead:

```typescript
// targeting a deployed preview instead of starting one
export const { cleanup, website } = await specification.website({
    url: 'https://preview-1234.my-site.pages.dev',
});
```

Exactly one of `server` and `url` is given. Build the site before the tests, in the command that runs them: `server` starts what the build left.

### Options

| Option      | What it does                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `server`    | How to start the site: [a process](../reference/services.md#process-the-one-shape-an-external-process-takes), its options, or `(services) => ...` returning either |
| `url`       | The address of a site already running                                                                                                                              |
| `services`  | What must be up before the site: a database, an API                                                                                                                |
| `backend`   | `{ env, port? }`: a local server that [answers the site's requests](#declared-backend); needs `server`                                                             |
| `external`  | `'allow'` or `'block'`: [requests that leave the site](#cross-origin-policy-external)                                                                              |
| `root`      | Where `command` runs, when the search is not enough (rule `no-redundant-root`)                                                                                     |
| `transform` | A last resort: [rewrites what is compared](../reference/website-runs.md#noise-the-framework-writes), for noise no token names                                      |

If the site never answers on `ready`, or exits first, the constructor fails with the command's output. It hands back `{ website, cleanup, url }`.

**Services start before the site**, in the order you declare them. `server` can be a function that receives them, so the site gets the real address of its database ([an example](../reference/services.md#process-the-one-shape-an-external-process-takes)). A website chain has no `.seed()`: the database is filled by its own `docker/<service>/init.sql`, or by a `before:` command.

## The chain

### Two actions

**`.fetch(path)`** sends one request, opens no browser, and never follows a redirect. The redirect is the result:

```typescript
test('surfaces a permanent redirect without following it', async () => {
    // Given - the legacy path
    const result = await website.fetch('/old');

    // Then - the 308 IS the result, with its target readable
    expect(result.status).toBe(308);
    expect(result.location).toBe('/');
});

test('serves robots.txt as plain text', async () => {
    // Given - the robots surface
    const result = await website.fetch('/robots.txt');

    // Then - the whole file matches one golden
    expect(result.headers['content-type']).toBe('text/plain');
    expect(result.body).toMatch(file('./__expected__/robots.txt'));
});
```

Another method goes in an option: `.fetch(path, { method: 'POST' })`, or `DELETE`, `HEAD`, `OPTIONS`, `PATCH`, `PUT`.

**`.visit(path, scenario?)`** opens the page in Chromium Headless Shell. Each visit gets a fresh browser context. Install Playwright and the shell once.

```bash
npm install -D playwright && npx playwright install --only-shell chromium
```

CI needs the browser too. The shared Check workflow of [studio-actions](https://github.com/jterrazz/studio-actions) installs it, and keeps it cached, when you pass `browsers: true`.

### Visit scenarios: the When

A scenario is what the visitor does before the capture, so the result describes the page at the end, after a click that navigated too:

```typescript
test('navigates to another page and captures where it landed', async () => {
    // Given - a visitor on the homepage
    const result = await website.visit('/', async (visitor) => {
        // When - they follow the articles link
        await visitor.click(link('Articles'));
    });

    // Then - the result is the destination page
    expect(result.url).toContain('/articles');
    expect(result.content.text).toContain('All articles');
});
```

It holds gestures only (rule `no-expect-in-scenario`). The verbs are `click`, `fill`, `press`, `select`, `check`, `hover`, `drag`, `goto`, `see` and `gone`. The elements are named by role and by whole name, and a name that matches two elements is refused with ways to choose. [The visitor](../reference/visitor.md) has the whole vocabulary. Its landmarks, such as `navigation()`, and its modifiers, `focused`, `disabled`, `selected` and `valued`, all work here.

### Setups

| Setup                              | What it does                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `.headers({ ... })`                | Sets request headers, for both actions; repeated calls merge                    |
| `.clock(iso)`                      | Pins the page's date                                                            |
| `.storage({ local, session })`     | Fills the browser's storage before the page loads                               |
| `.intercept(stub)`                 | Says what the [backend](#declared-backend) replies                              |
| `website.with({ clock, headers })` | Shares a setting [across a file](../concepts/conventions.md#what-a-file-shares) |

A header is a good way to see the site as a crawler does:

```typescript
test('sends chain headers on the raw exchange', async () => {
    // Given - an AI crawler user agent
    const result = await website.headers({ 'User-Agent': 'GPTBot/1.0' }).fetch('/robots.txt');

    // Then - the exchange succeeds like any other client
    expect(result.status).toBe(200);
    expect(result.body.text).toContain('Allow: /');
});
```

### Setup: `.clock()`

```typescript
test('stamps the moment the page was opened', async () => {
    // Given - the page's calendar pinned for this visit
    const result = await website.clock('2026-03-04T09:30:00Z').visit('/clock');

    // Then - the rendered stamp is the stated instant
    expect(result.content.text).toContain('2026-03-04T09:30:00.000Z');
});
```

The date is set before the page's first script runs. It pins the page and never the server: a list of the last hour is still computed with the server's own clock. For that, declare the stub relative to now, `http.json({ publishedAt: new Date(Date.now() - 60_000).toISOString() })`, and compare the stamp with a token.

A `.fetch()` opens no page, so it refuses a clock.

### Storage

```ts
const result = await website.storage({ local: { theme: 'dark' } }).visit('/settings');
```

`.storage('throws')` makes every read throw, as a browser that blocks site data does. A later call replaces the earlier one. A seed sets the initial values. When the page removes a key, opening another page in that visit leaves it removed. The refusal applies on every navigation. A `.fetch()` refuses it.

## The result

What a visit gives back:

| Member                            | What it gives you                                                |
| --------------------------------- | ---------------------------------------------------------------- |
| `result.tree`                     | The outline a screen reader walks                                |
| `result.head`                     | The title, canonical address, languages and metas, as one object |
| `result.content`                  | The visible text                                                 |
| `result.jsonLd`                   | Every block of structured data, as one list                      |
| `result.status`, `result.url`     | The status, and the final address                                |
| `result.console`, `result.errors` | Every message, and only the errors                               |
| `result.html`                     | The full markup                                                  |

[Website runs](../reference/website-runs.md#every-member) lists the others, and what a `.fetch()` returns.

### One golden per page, for each question

**What does the page say?** Compare its outline. It holds still when a screenshot does not, and it shows what the markup means:

```typescript
test('lays the article out as a reader walks it', async () => {
    // Given - the fixture article page
    const result = await website.visit('/articles/hexagonal');

    // Then - the outline is what a screen reader would walk
    expect(result.tree).toMatch(file('./__expected__/article.aria.yaml'));
});
```

**What do search engines read?** Compare `result.head`, and `result.jsonLd` for the structured data:

```typescript
test('captures the full head surface of a rendered page', async () => {
    // Given - the fixture homepage
    const result = await website.visit('/');

    // Then - one golden covers title, canonical, alternates, and metas
    expect(result.status).toBe(200);
    expect(result.head).toMatch(file('./__expected__/home.head.json'));
});
```

**Is the console clean?** Both streams are text:

```typescript
test('keeps a clean page silent on both streams', async () => {
    // Given - the healthy homepage
    const result = await website.visit('/');

    // Then - no console output at all
    expect(result.console.text).toBe('');
    expect(result.errors.text).toBe('');
});
```

`TEST_UPDATE=1` writes the files.

## Declared backend

A site usually calls an API. Name the variable it reads the address from, and the framework starts a small server and fills it in:

```typescript
// specs/website/website.specification.ts
export const { cleanup, website } = await specification.website({
    server: { command: 'npm run start', ready: '/' },
    backend: { env: 'API_URL' },
});

afterAll(cleanup);
```

Each test then says what that server replies, with [stubs](../reference/stubs.md):

```typescript
import newsroom from './__setup__/stubs/newsroom.stubs.js';

describe('declared backend', () => {
    test('renders the events feed from the declared backend', async () => {
        // Given - the backend under stub for this chain
        const result = await website.intercept(newsroom).visit('/events');

        // Then - the page rendered what the stub declared
        expect(result.content.text).toContain('Jazz night at the harbour');
        expect(result.errors.text).toBe('');
    });
});
```

Stubs are replaced at each chain. A request none of them matches is answered 501, and the visit fails with the list of those requests. With no stub at all, nothing is checked. A `port` keeps the address the same from run to run.

It needs `server`: a deployed site read its API address when it was deployed. [Website runs](../reference/website-runs.md#the-stub-backend) has the exact behaviour.

## Cross-origin policy (`external`)

With `server`, every request that leaves the site is blocked, so no analytics or advert changes your result. With `url`, they go through, since a deployed site needs its assets. `external` states the opposite. An error the browser logs because the policy blocked something stays out of `result.errors`.

## When a scenario fails

The error gives the path of a full-page screenshot, taken at the moment it failed, under `.artifacts/vitest/evidence/`. It stays until the next run starts.

## Where the files go

```text
specs/website/
├── website.specification.ts
└── <domain>/
    ├── <aspect>.spec.ts
    ├── __expected__/
    └── __setup__/stubs/
```

There is no `__seeds__/` nor `__requests__/`. How to group many pages is in [Website runs](../reference/website-runs.md#file-many-pages).

## Pitfalls

- **Using `see()` to prove that something left.** An element that never came looks the same. Use `gone()`.
- **Reaching for `testId()` to end an ambiguity.** Search inside a region with `within()` instead. `testId()` is for an element with no name, and asks for a comment saying so.
- **Comparing the outline to prove the focus.** It does not carry it: use `see(focused(...))`.
- **Reading `result.head` field by field.** Compare it whole. Keep `canonical`, `alternates` and `meta()` for a single check.
- **Calling `.intercept()` without `backend`.** It fails at once and names the option to add.
- **A site that uses `next/font/google`.** Its build downloads fonts, so the suite needs the network. Load the font from your repository with `next/font/local`.

## Next

- [The visitor](../reference/visitor.md): every verb, and how an element is named.
- [Website runs](../reference/website-runs.md): every member of the result, and how to file many pages.
- [Component specs](component-specs.md): test one part of the page on its own.
