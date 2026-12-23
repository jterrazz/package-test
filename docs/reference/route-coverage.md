# Route coverage

How the `api` project finds the routes no test asked for, when it fails a run, and when it stays silent. [API specs](../guides/api-specs.md#route-coverage) has the short version.

Every request a test sends is recorded. After the last test, the run names each route the app declares that no request reached. The `api()` project does the measuring, so a project written by hand measures nothing.

## What is measured

- **The table is the app's own**: Hono's `app.routes`, read from the app each `specification.api()` started. It cannot drift from what served the tests.
- **A middleware is left out.** By Hono's own rule, that is a handler that takes `next`. A route `app.all()` declares is judged like any other, reached by any method.
- **A path parameter** (`:id`) takes any one segment. A `*` at the end takes the rest of the path.
- **A request written as a template is matched by its template.** `.get('/users/:id', { params: { id: 'me' } })` reaches `GET /users/:id`, and never a `GET /users/me` that the filled path also fits.

## The ratchet

A route no test reached fails the run, and each one is named. `TEST_UPDATE=1` records the count in `.studio/baseline.json`, under `test`, as `routes/unreached`. The other recordings of the checker keep that key.

The count is exact in both directions. A run that reaches more routes fails too, until `TEST_UPDATE=1` records the lower number. So the debt can only fall, and the file always tells the truth.

## When a run is not judged

A run is judged, and recorded, only when it is green and whole:

| The run                                         | It prints                                           | Why                                                                                           |
| ----------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Has a failed file                               | `api routes: not judged`, and how many files failed | That file may not have sent its requests; `TEST_UPDATE=1` keeps the entry                     |
| Is a shard (`--shard`)                          | `api routes: not judged`                            | It holds a part of the requests, written to `.artifacts/vitest/routes/shard-<index>-<count>/` |
| Is a merge (`--merge-reports`)                  | nothing                                             | A merge runs no global setup                                                                  |
| Is partial: `--changed`, a file filter, or `-t` | `api routes: not judged, since a partial run ...`   | It reached only some routes                                                                   |

A shard filtered with `-t` marks its folder partial, and is not judged at the merge either.

## A route taken on any method

A route such as `app.all('/mcp', ...)` answers every verb, so its specs belong in one folder whatever they send. The checker files specs without running the app, so you name such routes, each with its reason:

```jsonc
// in the `test` section of studio.config.ts
{ "methodless": { "/mcp": "the MCP transport answers GET and POST" } }
```

The run compares the list with the app's table and fails on each mismatch, under `TEST_UPDATE=1` too:

- a route the app takes on any method that the list misses;
- a path the list names that the app takes on some methods only, or does not have.

The list is judged whenever the app shows a table of its own, whether or not an OpenAPI document is declared. Any other app leaves it unjudged.

## An app with no route table

Name an OpenAPI document in `test: { routes: './openapi.yaml' }`, as [API specs](../guides/api-specs.md#an-app-that-is-not-hono) shows. An app that shows no table and has no document fails the run.
