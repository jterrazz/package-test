# Assertions

Compare what a test got with what you expect. This page lists every result, what it can be compared with, and when to write `await`.

```typescript
expect(result.response).toMatch(`
    HTTP/1.1 201 Created
    content-type: application/json

    {"id": "{{uuid}}", "name": "Alice"}
`);
await expect(result.table('users')).toMatch([[1, 'Alice', 'alice@example.com']]);
expect(result.stdout).toMatch(file('./__expected__/help.txt'));
```

Everything goes through `expect()`. A result has no assertion method of its own (rule `result-accessor-read-only`), and its type offers only the matchers that make sense for it.

## The two global rules

### One verb compares a whole result, and its argument says where the expectation lives

`toMatch` compares the whole result (rule `one-verb-per-meaning`). Give it a value written in the test, or a file when several tests share it:

| Subject                                                     | The value written in place                                              | On disk                 |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------- |
| `result.response`                                           | its `.http` text: status line, the headers it lists, the body           | `file('./<name>.http')` |
| a stream (`stdout`, `stderr`, `error`, `tree`, `text(...)`) | its text                                                                | `file('./<name>.txt')`  |
| a json (`json`, `value`, `head`, `screen`)                  | its value: an object, a list, a scalar                                  | `file('./<name>.json')` |
| `result.table(...)`                                         | its rows: one array of cells per row, every column in the table's order | none                    |
| `result.directory(...)`, `result.filesystem`                | none: a value states no tree                                            | `directory('./.../')`   |
| a container                                                 | none: asserted running, `toBeRunning()`; its logs are streams           | none                    |

**A text written in the test** may start on its own line and follow the test's indentation. The first line break, the last line's spaces and the shared indentation are removed. [Tokens](tokens.md) and `match.*` work in the test as in a file.

**A string is the whole text, and not a part.** To look for a part, compare the text itself: `expect(result.stdout.text).toMatch(/built/)`, or `.toContain('built')`. On a plain string, `toMatch`, `toBe` and `toContain` are vitest's own.

**A file is named by its path from the test**, in full, in the test itself (rules `disk-named-by-relative-path`, `paths-named-in-the-test`):

- `file('./__expected__/help.txt')` is one file. Its extension is required (rule `golden-path-has-extension`), and update mode creates its folder (rule `golden-path-creates-folders`).
- `directory('./__expected__/shop-scaffold/')` is a whole folder, and ends with `/`.

Files usually sit in `__expected__/` beside the test, and are read exactly where the path says (rule `golden-read-from-its-path`).

### Sync vs async

Write `await` only where the matcher reads something outside the test. This is the whole list:

| Compared                                            | Because it                    |
| --------------------------------------------------- | ----------------------------- |
| `result.table(...)`                                 | Runs a query                  |
| A folder, `toMatch(directory(...))`                 | Reads the disk                |
| A container                                         | Asks Docker                   |
| Anything from a **component** (`tree`, `html`, ...) | Crosses from the page to Node |

Everything else is direct: a response, `stdout`, `stderr`, `json`, `value`, `error`, and the `tree` of a **website** page.

The linter catches both mistakes. A missing `await` would let the test pass without checking anything (`typescript/no-floating-promises`), and a needless one is refused too (`typescript/await-thenable`).

## Matcher summary

| Matcher                   | Works on                                                                                    | `await`                         |
| ------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------- |
| `toMatch(<value>)`        | `response`, `stdout`, `stderr`, `error`, `tree`, `text(...)`, `json`, `value`, `table(...)` | For a table, and in a component |
| `toMatch(file(...))`      | The same, except a table                                                                    | In a component                  |
| `toMatch(directory(...))` | `directory(...)`, `filesystem`                                                              | Yes                             |
| `toBeEmpty()`             | `table(...)`. For a stream, write `expect(result.stderr.text).toBe('')`                     | Yes                             |
| `toBeRunning()`           | `container(...)`                                                                            | Yes                             |
| Vitest's own              | Every plain value                                                                           | As in vitest                    |

`.not` works on all of them.

## Scalars: native `expect`

| Subject                                     | Type                               | Example                                                                                                                                     |
| ------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `result.status`                             | `number`                           | `expect(result.status).toBe(201)`                                                                                                           |
| `result.exitCode`                           | `number`                           | `expect(result.exitCode).toBe(0)`                                                                                                           |
| `result.filesystem.cwd`                     | `string`                           | `expect(result.filesystem.cwd).toContain('/tmp/')`                                                                                          |
| `result.response.body`                      | parsed body                        | `expect(result.response.body).toEqual({ error: 'User 999 not found' })`                                                                     |
| `result.json.value`                         | parsed JSON                        | `expect(result.json.value).toMatchObject({ name: 'shoply' })`                                                                               |
| `result.stdout.grep(pattern)`               | `TextAccessor`                     | `expect(result.stdout.grep('broken.yaml').text).toContain('missing price')`                                                                 |
| `result.file(path).exists`                  | `boolean`                          | `expect(result.file('dist/index.js').exists).toBe(true)`                                                                                    |
| `result.file(path).content`                 | `string`                           | `expect(result.file('shoply.yaml').content).toContain('name: my-shop')`                                                                     |
| `result.stdout.text`                        | `string`                           | `expect(result.stdout.text).toBe('')`: ANSI stripped, `transform` applied                                                                   |
| `result.stdout.raw`                         | `string`                           | `expect(result.stdout.raw).toMatch(/\u001B\[31m/u)`: the capture as it was                                                                  |
| `result.containerIds`                       | `string[]`                         | `expect(result.containerIds).toHaveLength(1)`                                                                                               |
| `result.requests`                           | `{ body, headers, method, url }[]` | `expect(result.requests.map(({ body }) => body)).toStrictEqual([{ report: 'daily' }])`: what the binary sent its declared backend, in order |
| `await result.filesystem.files()`           | `string[]`                         | `expect(await result.filesystem.files()).toContain('shoply.lock')`                                                                          |
| `await cli.run(file('./<case>.spec.yaml'))` | `CliResult`                        | the document asserts itself; the LAST run's result comes back; see [Spec documents](../guides/spec-documents.md#three-ways-to-run-one)      |

`.text` is the text without colour codes and after your `transform`. `.raw` is the output as it was.

## `result.response`: HTTP response (api)

It is compared in this order: the status line, the headers you list, then the body. Headers you do not list are ignored (rule `expected-headers-are-a-subset`). A `#name` on a token asks for the same value everywhere:

```http
HTTP/1.1 201 Created
Location: /orders/{{uuid#order}}

{ "id": "{{uuid#order}}" }
```

A failure names the part that differs:

```text
Response status mismatch (./__expected__/user-created.http)
  expected: 201
  received: 500
```

A wrong header reads the same way, with `(absent)` when it is missing. A wrong body is shown line by line. Tokens appear as you wrote them, so a `{{uuid#order}}` that changed shows as two different lines.

A deployed API that never answered is one line, `unreachable: <reason>` ([Unreachable is a result](../guides/api-specs.md#unreachable-is-a-result)), and is compared like a status line:

```text
Response outcome mismatch (the value in place)
  expected: unreachable: timeout
  received: HTTP/1.1 200
```

## `result.table(name, { database }?)`: database tables (api, job, cli, integration)

```typescript
await expect(result.table('orders', { database: 'db' })).toMatch([
    [1, 'pending', 1250, '{{iso8601}}'],
]);
```

The whole table is compared: every row, and every column in the table's order. A cell is a value, a [token](tokens.md) or a `match.*`. The first row a test inserts has id `1` ([why](services.md#per-worker-isolation)), and a date is compared as ISO text.

**Rows have no order.** Each row you write is paired with one that matches. When the order is what you test, use `toMatch(rows, { ordered: true })`: rows are then read in the order of the first column.

**Name the database** only when you declared several ([The rule](services.md#the-database-rule)).

A failure prints the table with its column names. Rows that match appear once. Each of the others is shown against the row it resembles most. A matcher appears as its token, for example `{{uuid}}`, `{{ref#order}}`, `{{ref#intent!order}}` or `{{regex:...}}`. A failed `toBeEmpty()` says how many rows it found.

**An update keeps your order.** `TEST_UPDATE=1` leaves the rows where you wrote them, and adds a new row after them, so the diff shows only what changed.

`toBeEmpty()` is for tables only. On a stream it does not compile.

## `result.stdout` / `result.stderr`: stream subjects (cli, container `exec`)

| Write                                                            | To compare                    |
| ---------------------------------------------------------------- | ----------------------------- |
| `expect(result.stdout).toMatch('built in {{duration}}\n')`       | The whole output              |
| `expect(result.stdout).toMatch(file('./__expected__/help.txt'))` | The whole output, from a file |
| `expect(result.stderr.text).toContain('Unknown command')`        | A part                        |
| `expect(result.stdout.text).toMatch(/built in \d+ms/u)`          | A part, by pattern            |

Colour codes are removed before comparing. A failure shows the lines side by side, tokens as you wrote them. So a line with `{{duration}}` can appear as different even when only another line is wrong.

`.grep(pattern)` keeps the block that matches, and can be compared like a stream:

```typescript
// .grep() returns a TextAccessor: chainable and snapshot-able, so the same
// Token grammar applies as on the stream itself.
expect(result.stdout.grep('products/ok.yaml').text).not.toContain('error'); // absence probe
expect(result.stdout.grep('products/broken.yaml')).toMatch(file('./__expected__/broken-block.txt')); // snapshot a block
```

## `text(value)`: any string as a stream subject

Compare any string as you would an output, with tokens and a file. It is most useful for a long error message, compared whole instead of piece by piece:

```typescript
import { text } from '@jterrazz/test';

// Capture a rejection message cleanly, then golden the whole thing.
async function catchMessage(assertion: () => unknown): Promise<string> {
    try {
        await assertion();
    } catch (error: any) {
        return error.message;
    }
    throw new Error('expected the assertion to throw, but it passed');
}

const message = await catchMessage(() =>
    expect(result.response).toMatch(file('./__expected__/wrong-body.http')),
);
// Volatile fragments (paths, durations, ids) go through tokens: {{path}}, {{duration}}, {{uuid}}...
expect(text(message)).toMatch(file('./__expected__/errors/wrong-body-error.txt'));
```

Colour codes are removed, and `.text`, `.raw` and `.grep()` work as above.

## `result.json`: parsed stdout (cli)

`expect(result.json).toMatch({ name: 'shoply', id: '{{uuid}}' })`, or a `.json` file. Every key counts, in both directions. A failure lists the missing keys, the extra ones, and the values that differ. To check a part, use `result.json.value` with `toMatchObject`.

## `result.file(path)`: single files in the cwd (cli)

Two plain values, for vitest's own matchers:

| Property   | Type      | Example                                                                         |
| ---------- | --------- | ------------------------------------------------------------------------------- |
| `.exists`  | `boolean` | `expect(result.file('my-shop/.env').exists).toBe(false)`                        |
| `.content` | `string`  | `expect(result.file('my-shop/shoply.yaml').content).toContain('name: my-shop')` |

## `result.directory(name)`: tree snapshots (cli)

`await expect(result.directory('my-shop')).toMatch(directory('./__expected__/shop-scaffold/'))` compares the files and what is in them, with tokens. A failure has three groups: `added`, `removed` and `changed`, the last with a diff for each file.

Comparison and recording use the same file list. Both skip `.git` (in any case), `.DS_Store`, `node_modules`, `.next`, `dist`, `.turbo` and `.cache` at every level. Both require a real output directory with regular files and directories. A link in the compared tree fails the assertion. Binary files containing a NUL or invalid UTF-8 compare byte for byte.

Update mode prepares the new tree before replacing the recording. It refuses to overwrite a `.git` file or directory, even inside ignored output. Inspect an old recording containing Git metadata before moving it aside. Keep the recording separate from the output and outside any path that would replace the spec folder. A shared relative directory such as `../__expected__/tree/` works.

## `result.filesystem`: the whole cwd (cli)

The same, for the whole working folder. `await result.filesystem.files()` returns the sorted list of files, for a native matcher.

## Container subjects (docker-aware cli)

They exist when the runner declares [`docker`](../guides/cli-specs.md#docker-aware-mode). Bind the result with `await using`, so the containers are removed (rule `docker-exec-bound-with-await-using`).

| Subject / matcher                                     | Sync/async | Example                                                                                                |
| ----------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------ |
| `container.exists` (read)                             | sync       | `expect(result.container('nope').exists).toBe(false)`                                                  |
| `expect(container).toBeRunning()`                     | **async**  | `await expect(shop).toBeRunning()`                                                                     |
| `container.file(path).content` (read)                 | sync API   | `expect(shop.file('/app/shoply.yaml').content).toContain('name: alpha')`                               |
| `container.exec(cmd)` (read)                          | async read | `const inside = await shop.exec('ls /app')` then `expect(inside.stdout.text).toContain('shoply.yaml')` |
| `container.stdout` / `.stderr` (logs, stream subject) | sync       | `expect(shop.stdout.text).toContain('shop ready')`                                                     |

**Reading is direct, and only the matcher is awaited.** A property such as `exists`, `running`, `status` or a file's content is read the first time you use it.

**A container that is not there** has `exists: false`, and does not throw. When two containers share the name, the read is refused and lists both. For one that was removed, check `exists`; `.not.toBeRunning()` is for one that stopped.

**By its id.** The runners of `specification.api()` and `specification.cli()` also have `docker(id)`, which returns the same thing. Use it for an API that starts a container and answers with its id. A job runner has none.

## `result.tree`: the accessibility outline (website, component)

The page as a screen reader walks it. It is the one file to compare for anything on screen, since a font or a scrollbar does not change it:

```typescript
// A website page: the capture is already on the node side.
expect(result.tree).toMatch(file('./__expected__/home.aria.yaml'));

// A component: the capture is read INSIDE the page, so the read is IO.
await expect(result.tree).toMatch(file('./__expected__/two-of-two-hundred.aria.yaml'));
```

It holds roles, names, `[disabled]` and `[selected]`. It does not hold the focus: test that with `see(focused(...))` ([Modifiers](visitor.md#modifiers)).

## `result.html`: the markup (component)

For what the outline cannot say, such as a class or a `data-` attribute:

```typescript
expect(result.html.text).toContain('row row--live');
```

Prefer the outline. A user never meets a class name.

## `result.value` / `result.error`: what a call returned (integration)

`result.value` is text when the call returned a string, and JSON otherwise. `result.error` is what it threw:

```typescript
expect(result.value).toMatch(file('./__expected__/found.json'));
expect(result.value.text).toContain('Alice');
```

```typescript
expect(result.error).toMatch(file('./__expected__/refused.txt'));
expect(result.error.text).toBe(''); // nothing was thrown
```

Only one of them is filled. [Integration specs](../guides/integration-specs.md#the-result) says more.

## Two helpers that are not matchers

**`required(value, why)`** returns the value, or fails and says what was missing. It replaces a `!` that explains nothing:

```typescript
import { required } from '@jterrazz/test';

const body: { id?: number } = { id: 7 };
const id: number = required(body.id, 'the creation reply carries the new id');
```

It refuses `null` and `undefined` only. `0`, `''` and `false` go through.

**`waitUntil(predicate, { timeout?, interval?, why? })`** waits for something to become true, such as a file or a message in a queue. A fixed sleep is slow on a fast machine and fails on a slow one, so rule `no-sleep` refuses it:

```typescript
import { waitUntil } from '@jterrazz/test';

const outbox: string[] = [];
await waitUntil(() => outbox.length === 1, { why: 'the job wrote its one message' });
```

It gives up after 5,000 ms and looks every 50 ms, unless you say otherwise. A pinned `clock.at()` does not stop it. Under `clock.run()`, use `clock.advance(ms)` instead ([The clock](time-and-doubles.md#the-clock)).

## Update mode

`TEST_UPDATE=1`, or `vitest -u`, writes what the test got instead of failing. It works for every `toMatch` on a result, in the test or in a file, and keeps your tokens. `{ frozen: true }` protects one that is wrong on purpose ([how it works](tokens.md#update-mode-tokens-are-preserved)).

## Common mistakes

- **`result.stdout.toContain('x')`.** Write `expect(result.stdout.text).toContain('x')`.
- **`expect(result.stdout.text).toMatch('help.txt')`.** It passes when the output contains those words. Write `expect(result.stdout).toMatch(file('./__expected__/help.txt'))`.
- **`file('help.txt')`, or a file with no extension.** Both are refused. Start with `./` and keep the extension (rule `disk-named-by-relative-path-at-runtime`).
- **Looking for a part of `.raw`.** `toContain` on it is refused (`no-raw-bypass`). Use `.text`, or a pattern on `.raw` when you test colours.
- **`.not.toMatch(file(...))` to say "not this".** It passes for any difference at all. Compare with what you do expect.
- **An expected file that is wrong on purpose, not frozen.** The next update overwrites it ([Frozen fixtures](tokens.md#frozen-fixtures-opting-a-negative-fixture-out-of-the-rewrite)).
