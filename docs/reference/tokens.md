# Tokens

Write `{{uuid}}` or `{{iso8601}}` where a value changes at each run, and compare everything else exactly.

```http
### __expected__/order-created.http: tokens in a header AND the body
HTTP/1.1 201 Created
Location: /orders/{{uuid#order}}

{ "id": "{{uuid#order}}", "total": "{{number}}", "createdAt": "{{iso8601}}" }
```

There are 21, the same everywhere, and an unknown one is an error (rule `no-unknown-token`).

## Where tokens work

| In                                   | Where in it                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| A value written in the test          | Anywhere                                                                         |
| `__expected__/*.http`                | Headers and body                                                                 |
| `__expected__/*.json`                | Any string value                                                                 |
| `__expected__/*.txt` and other texts | Anywhere                                                                         |
| `<case>.spec.yaml`                   | The outputs and the `files:` texts; never the description, a command or an input |

```text
### __expected__/help.txt: tokens in a TEXT snapshot
shoply v{{semver}}
Started at {{iso8601}} in {{workdir}}
Done in {{duration}}
```

**In JSON, keep the quotes**: `"total": "{{number}}"`, so the file stays valid. `{{number}}`, `{{int}}`, `{{float}}` and `{{port}}` match the number `42` as well as the text `"42"`.

**Colour codes are removed first**, so an expected output never contains any.

## The vocabulary: all 21 tokens

### Identifiers

| Token      | Matches                                        | Example value                          |
| ---------- | ---------------------------------------------- | -------------------------------------- |
| `{{uuid}}` | RFC 4122 UUID, `8-4-4-4-12` hexadecimal groups | `3f2c9b6e-8a41-4c8f-9d2a-1b7e5f0c4d3e` |
| `{{ulid}}` | ULID, 26 Crockford base32 characters           | `01J2X3YV5T8Q4R9K7M6N1P0ZSD`           |

### Time

| Token          | Matches                                                       | Example value                |
| -------------- | ------------------------------------------------------------- | ---------------------------- |
| `{{iso8601}}`  | Full ISO 8601 timestamp (date + time, `Z` or offset)          | `2026-07-16T10:32:05.123Z`   |
| `{{date}}`     | Calendar date, `YYYY-MM-DD`                                   | `2026-07-16`                 |
| `{{time}}`     | Wall-clock time, `HH:MM[:SS]` (seconds and fraction optional) | `10:32:05`                   |
| `{{duration}}` | Elapsed-time string as printed by tooling                     | `340ms`, `1.24s`, `2m`, `3h` |

### Numbers

| Token        | Matches                                | Example value |
| ------------ | -------------------------------------- | ------------- |
| `{{number}}` | Any numeric value (integer or decimal) | `109`, `4.5`  |
| `{{int}}`    | Integer only                           | `42`          |
| `{{float}}`  | Decimal with a fractional part         | `0.97`        |

### Versions & hashes

| Token        | Matches                                                            | Example value         |
| ------------ | ------------------------------------------------------------------ | --------------------- |
| `{{semver}}` | Semantic version (`major.minor.patch`, optional pre-release/build) | `9.0.0`, `9.1.0-rc.1` |
| `{{sha}}`    | Commit/content hash digest (hexadecimal, git-style)                | `f690adf...`          |
| `{{hex}}`    | Hexadecimal string                                                 | `deadbeef`            |
| `{{base64}}` | Base64 string (padding included)                                   | `aGVsbG8=`            |

### Network

| Token       | Matches                          | Example value                         |
| ----------- | -------------------------------- | ------------------------------------- |
| `{{port}}`  | TCP/UDP port number (0 to 65535) | `54321`                               |
| `{{ip}}`    | IP address                       | `127.0.0.1`                           |
| `{{url}}`   | Absolute URL with scheme         | `https://rates.example.com/v1/latest` |
| `{{email}}` | Email address                    | `visitor@site.test`                   |

### Paths

| Token         | Matches                               | Example value                  |
| ------------- | ------------------------------------- | ------------------------------ |
| `{{path}}`    | A path on disk                        | `/tmp/x/dist/index.js`         |
| `{{workdir}}` | The exact working folder of this test | `/tmp/.../spec-command-a1B2c3` |

`{{workdir}}` is not a pattern: the framework created that folder and knows its name. It is the resolved path, as a program reports it, after any symbolic link. `$WORKDIR` in `.env()` is the same path, so `.env({ CACHE_DIR: '$WORKDIR/cache' })` comes back as `{{workdir}}/cache`.

### Generic

| Token        | Matches                               |
| ------------ | ------------------------------------- |
| `{{string}}` | Any string                            |
| `{{any}}`    | Anything: an object, a number, `null` |

Inside a longer text, `{{any}}` widens only its own place, and what surrounds it must still match. With text on both sides on its line, it stays on that line.

## `#ref` captures

Add a name to ask for the same value twice: `{{uuid#order}}`. The first one captures, and every other must be equal:

```http
### __expected__/order-created.http: {{uuid#order}} appears 3 times, all must be equal
HTTP/1.1 201 Created
Location: /orders/{{uuid#order}}

{
    "id": "{{uuid#order}}",
    "paymentIntent": { "orderId": "{{uuid#order}}" }
}
```

A name lasts for one test. Its files and its code share it. When a value differs, the message shows both.

## `match.*`: the same vocabulary in code

Every token has a function of the same name, such as `match.uuid()` or `match.workdir()`. They are most useful in table rows:

```typescript
import { match } from '@jterrazz/test';

await expect(result.table('orders', { database: 'db' })).toMatch([
    [match.uuid(), 'pending', match.number(), match.iso8601()],
]);
```

Four forms exist in code only:

| Code-only                         | Meaning                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| `match.regex(/.../)`              | Arbitrary pattern, the escape hatch when no token fits                                      |
| `match.ref(name)`                 | Capture on first use, require equality afterwards (same namespace as `{{token#name}}` refs) |
| `match.ref(name, { not: other })` | Additionally require **inequality** with another captured ref                               |
| `match.includes(substring)`       | Containment: the value holds the substring; used mostly in a stub's request filter          |

```typescript
// intent.order_id === orders.id, but intent.id ≠ orders.id
await expect(result.table('orders', { database: 'db' })).toMatch([[match.ref('order'), 'pending']]);
await expect(result.table('payment_intents', { database: 'db' })).toMatch([
    [match.ref('intent', { not: 'order' }), match.ref('order')],
]);
```

## Update mode: tokens are preserved

`TEST_UPDATE=1`, or `vitest -u`, writes what the test got, and keeps your tokens (rule `no-volatile-literal`). From this output:

```text
shoply v9.1.0
Started at 2026-07-17T09:12:44.031Z in /tmp/jterrazz-test-runs-501/48213-Xk2pQa/spec-command-x9Y8z7
Done in 0.83s
```

and this file:

```text
shoply v{{semver}}
Started at {{iso8601}} in {{workdir}}
Done in {{duration}}
```

nothing changes, since a token covers every difference.

- **The working folder is replaced for you.** A new line `Cache dir: <the folder>/.cache` is written `{{workdir}}/.cache`. A date in a new line is written as it is, and you put the token.
- **A missing or blank file is recorded.** Name it in the test and run: you never create it first.
- **A recorded response** holds the status, the `content-type` and the body. A deployed API records the headers its specification names in `recordedHeaders`, keeps no body where there was none, and writes `unreachable: <reason>` when nothing answered ([Deployed target](../guides/api-specs.md#deployed-target-url)).

### Use it well

An updated file is this run's output, not a proof. So:

1. **Update the kind you changed**, and nothing else: `TEST_UPDATE=1 npx vitest --run --project <kind>`.
2. **Read the diff.** Each changed line is a changed behaviour. If you cannot explain one, you may be recording a bug.
3. **Run again without the flag.** This run is the one that proves something.

### A value written in place is rewritten in the test

A `toMatch(<value>)` is replaced in your test file, with your tokens kept. Write `toMatch('')` to have the value recorded. Outside update mode it fails, and names the run that fills it.

- **What it writes:** a text one level deeper than the call, a JSON value as JSON, a table one row per line. Numbers of five digits or more are grouped (`1_775_034_000_000`).
- **What it leaves alone:** a value that matches, one marked `{ frozen: true }`, and anything under `.not`.
- **When:** at the end of the run, after the report, so that a failure still points at the right line. In watch mode, when you quit. Until then the values wait in `.artifacts/vitest/in-place/`.
- **The style is yours:** each rewritten file is formatted by the oxfmt your project has, with its config. Without oxfmt, or without the preset, run `npx typescript fix`.

### What it refuses to record

An expectation that cannot fail is worth nothing, so update mode does not write:

- **over a call that threw.** Its value is `null`, and `toMatch(null)` would pass at every failure. Compare the error, or fix the call.
- **over a variable or a function call.** Only a value written there is replaced. The rows of a `test.each` are yours to fill.
- **`toMatch('')` on a plain string**, which matches any text. Rule `no-empty-substring-match` refuses it.

It also never touches a request in `__requests__/`, nor what you state in a `<case>.spec.yaml`: its description, commands, `env:`, `serve:`, `fixture:` and `files:`. Those `files:` are still checked during an update.

### Frozen fixtures: opting a negative fixture out of the rewrite

Some expected files are wrong on purpose, because the test is about the failure. Freeze them, or an update replaces them with the right answer:

```typescript
// A deliberately-wrong fixture: its diff rendering is the subject.
expect(() =>
    expect(result.response).toMatch(file('./__expected__/wrong-body.http'), { frozen: true }),
).toThrow(/Response mismatch/);
```

A frozen file is never written and never created, so a missing one fails even during an update, and the error says that it is frozen. Write the first version by hand. To change one, remove `{ frozen: true }`, update once, read the diff, and put it back in the same commit. Rule `negative-golden-frozen` finds the ones you forgot, inside `expect(() => ...).toThrow()` or `.rejects`.

### `transform` is a last resort

A runner's `transform` rewrites output before comparing. Use it only for noise no token covers. One that redoes a token's work is refused ([`no-transform-duplicating-tokens`](linting.md#no-transform-duplicating-tokens)).

## Known limitations

- **You cannot expect the text `{{uuid}}` itself.** It is always read as the token. Use `match.regex()` in code.
- **A token covers one line at an update.** It follows its line when others are inserted. When the output gains a second line of the same kind, that one is written as it is.
- **`{{float}}` accepts a whole number in JSON**, because JSON does not tell `42` from `42.0`. In a text, it needs the decimal.
- **`{{ip}}` is IPv4 only.**

## Appendix: canonical accepted forms (normative, as implemented)

The exact pattern of each token, from [`src/expectations/tokens/structural.ts`](https://github.com/jterrazz/package-test/blob/main/src/expectations/tokens/structural.ts):

| Token          | Accepted form (regex)                                                                                                                                                                                      | Notes                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `{{uuid}}`     | `[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}`                                                                                                                              | any RFC 4122 variant                                                                        |
| `{{ulid}}`     | `[0-9A-HJKMNP-TV-Z]{26}`                                                                                                                                                                                   | Crockford base32, uppercase                                                                 |
| `{{iso8601}}`  | `\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z\|[+-]\d{2}:\d{2})`                                                                                                                                          | date + time, `Z` or offset required                                                         |
| `{{date}}`     | `\d{4}-\d{2}-\d{2}`                                                                                                                                                                                        |                                                                                             |
| `{{time}}`     | `\d{2}:\d{2}(:\d{2}(\.\d+)?)?`                                                                                                                                                                             | seconds and fraction optional                                                               |
| `{{duration}}` | `\d+(\.\d+)?(ms\|s\|m\|h)`                                                                                                                                                                                 | strict: `ms`, `s`, `m`, `h` suffixes only                                                   |
| `{{number}}`   | `-?\d+(\.\d+)?([eE][+-]?\d+)?`                                                                                                                                                                             | JSON numbers also accepted as whole values                                                  |
| `{{int}}`      | `-?\d+`                                                                                                                                                                                                    | whole JSON value: `Number.isInteger`                                                        |
| `{{float}}`    | `-?\d+\.\d+`                                                                                                                                                                                               | whole JSON value: any finite number                                                         |
| `{{semver}}`   | `\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?`                                                                                                                                                       |                                                                                             |
| `{{sha}}`      | `[0-9a-f]{7,64}`                                                                                                                                                                                           | 7 to 64 lowercase hex chars (short SHA up to SHA-512)                                       |
| `{{hex}}`      | `[0-9a-fA-F]+`                                                                                                                                                                                             |                                                                                             |
| `{{base64}}`   | `[A-Za-z0-9+/]+={0,2}`                                                                                                                                                                                     |                                                                                             |
| `{{port}}`     | `\d{1,5}`                                                                                                                                                                                                  | range-checked to 0 to 65535 (embedded placeholders reject out-of-range values like `99999`) |
| `{{ip}}`       | `(\d{1,3}\.){3}\d{1,3}`                                                                                                                                                                                    | IPv4 only for now                                                                           |
| `{{url}}`      | `https?://[^\s"'<>]+`                                                                                                                                                                                      | http(s) schemes only                                                                        |
| `{{email}}`    | `[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+`                                                                                                                                                                     |                                                                                             |
| `{{path}}`     | `\.{0,2}/[^\s"'<>]*`                                                                                                                                                                                       | absolute (`/...`) or relative (`./...`, `../...`)                                           |
| `{{workdir}}`  | none (exact string equality with the spec's cwd, realpath form)                                                                                                                                            | never matches when the framework does not know the cwd                                      |
| `{{string}}`   | any string; embedded: `[^\n]*?` (single line)                                                                                                                                                              |                                                                                             |
| `{{any}}`      | anything; embedded: `[\s\S]*?` (crosses lines) where its line holds no text on one side of it (alone on a line, opening it or closing it); `[^\n]*?` where text frames it on its line (`"msg":"{{any}}",`) |                                                                                             |

## Pitfalls

- **Inventing one.** `{{timestamp}}` does not exist: use `{{iso8601}}`.
- **Writing `{{any}}` where a precise token exists.** It matches garbage too.
- **Expecting a `#name` to last.** Two tests never share one.
