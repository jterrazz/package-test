# Website runs

The exact terms of a website test: every member of its results, the browser, the stub backend, and how to file a site with many pages. [Website specs](../guides/website-specs.md) is the guide.

## Every member

What a `.visit()` returns:

| Member              | Type                  | Description                                                                                                               |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `result.status`     | `number`              | HTTP status of the main document response                                                                                 |
| `result.url`        | `string`              | Final URL, after redirects and any scenario navigation                                                                    |
| `result.title`      | `TextAccessor`        | `document.title`                                                                                                          |
| `result.head`       | `JsonAccessor`        | `{ title, canonical, alternates, metas }`: the one-golden-per-page SEO surface                                            |
| `result.jsonLd`     | `JsonAccessor`        | Every `application/ld+json` block, parsed, as one array                                                                   |
| `result.meta(name)` | `string \| undefined` | Content of a named meta: `.meta('description')`, `.meta('og:image')`                                                      |
| `result.canonical`  | `string \| null`      | The canonical `<link>` href, or null                                                                                      |
| `result.alternates` | flat map              | Hreflang alternates, keyed by language code                                                                               |
| `result.links`      | array                 | `<link>` elements of the head, in DOM order                                                                               |
| `result.content`    | `TextAccessor`        | Rendered body text (`document.body.innerText`)                                                                            |
| `result.html`       | `TextAccessor`        | Full serialized DOM (`document.documentElement.outerHTML`)                                                                |
| `result.console`    | `TextAccessor`        | Every console message, one `[type] text` line per message, and every uncaught exception as an `[error] Uncaught ...` line |
| `result.errors`     | `TextAccessor`        | Console errors only, plus any uncaught page error (`Uncaught Error: ...`)                                                 |
| `result.tree`       | `TextAccessor`        | The ARIA snapshot of the rendered `<body>`: the page's outline, as a golden                                               |

What a `.fetch()` returns:

| Member            | Type                  | Description                                                                |
| ----------------- | --------------------- | -------------------------------------------------------------------------- |
| `result.status`   | `number`              | HTTP status; 3xx surfaces exactly as sent, never followed                  |
| `result.location` | `string \| undefined` | The `location` header, or undefined                                        |
| `result.headers`  | flat map              | Response headers, lower-cased keys                                         |
| `result.body`     | `TextAccessor`        | Raw response body: `toMatch(file('./__expected__/robots.txt'))`, `.grep()` |
| `result.json`     | `JsonAccessor`        | Response body parsed as JSON                                               |

The outline comes from Playwright's `ariaSnapshot()`, the same call a component test makes, so the two can be compared.

```typescript
test('exposes canonical, alternates, and named metas directly', async () => {
    // Given - the fixture homepage
    const result = await website.visit('/');

    // Then - the accessors read the head without a golden...
    expect(result.canonical).toBe('https://site.test/');
    expect(result.alternates['x-default']).toBe('https://site.test/');
    expect(result.meta('og:title')).toBe('Fixture: Home');

    // ...or snapshot the whole surface at once
    expect(result.head).toMatch(file('./__expected__/home.head.json'));
});
```

```typescript
test('parses every json-ld block into one array', async () => {
    const result = await website.visit('/');

    expect(result.jsonLd).toMatch(file('./__expected__/home.jsonld.json'));
});
```

## Noise the framework writes

Some frameworks add their own metas to every page. A golden that holds them claims something your site never said, and every page's file grows the same lines. `transform` removes them from what is compared:

```typescript
export const { cleanup, website } = await specification.website({
    server: { command: 'npm run preview', ready: '/' },
    // the router's own metas, which no `{{token}}` can name
    transform: (text) => text.replaceAll(/,?"astro-view-transitions-[a-z]+":\s*"[^"]*"/gu, ''),
});
```

It applies to every compared reading: the head, the structured data, the content, the console. What the page said can still be read whole through `meta()`, `canonical` and `alternates`. Prefer a [token](tokens.md) wherever one fits (rule `no-transform-duplicating-tokens`).

## The browser

There is one browser per vitest worker, started by the first `.visit()`. A file that only fetches never pays for it. When the project [names its runner](vitest-projects.md#runner-files-that-share-one-worker), a worker keeps it from file to file.

It is Playwright's headless shell, the lighter of its two builds of Chromium. No video and no trace are recorded. A scenario that fails leaves one screenshot, attached to the original error and never in its place. It lives in the folder of its run, and the next run removes the evidence of every run that is over.

Playwright is needed only by `.visit()`. In CI, install its Chromium between the build and the tests, at the version of your lockfile.

## The stub backend

The website and mobile kinds share it. It is a plain Node HTTP server, started before the site.

| `backend` field | What it does                                                |
| --------------- | ----------------------------------------------------------- |
| `env`           | The variable the site reads the address from (website only) |
| `port`          | A fixed port; without it, a free one is chosen              |

- **Stubs belong to one chain.** The next chain replaces them all.
- **The first stub that matches answers**, unless it is used up. One with no `times` answers forever, so a page that fetches twice is fine.
- **A request that matches none** is answered 501, with the declared routes in its body, and recorded. When the action ends, it fails with every such request: method, path, count. A screenshot of a failed scenario is taken first.
- **A chain with no stub** is not checked.
- **The browser may call it directly.** It answers `OPTIONS` and allows every origin, and the `external: 'block'` policy lets it through.

With a `url`, `backend` is refused by the type and at run time.

## File many pages

**One file per page.** A golden one file reads is written in the test while it is short, and beside it when it is long. A domain folder may not nest (`specs-at-declared-depth`). So a page whose golden would sit among many others gets its own domain: `metadata/`, `sitemap/`, `feed/` and `not-found/`, beside `journeys/` and `redirects/`.

**Derive the page and its expectation together, or pin both.** A test that visits "the newest article" and compares it with a fixed file fails on the day someone publishes. A computed page with a fixed golden is the one pair to refuse in review.

**A table of pages is allowed, and the checker cannot see it.** `one-subject-per-spec` reads the paths written in a test, not those a `test.each` computes. A site that tests every redirect this way says so in its own guide. It prints each row as a line, `status source -> destination`, and compares the whole table with a value written in the test. Never derive the expected table from the source's own: a wrong row would then pass.

**The build belongs to the site's own gate.** `server.command` starts what the build left. Let the Makefile's `test: build` rebuild it, so that no test compares file dates before it starts.
