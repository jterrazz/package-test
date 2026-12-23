# Job specs (`specification.job`)

Run a background job by its name, against real databases and a network you control, then compare what it wrote. It covers scheduled jobs, queue consumers and nightly reports.

```typescript
// specs/job/nightly-report/pipeline.spec.ts: the job, and the aspect this file asks of it
import { file } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { job } from '../job.specification.js';
import pipeline from './__setup__/stubs/pipeline.stubs.js';

describe('pipeline', () => {
    test('nightly report classifies, prices and drafts', async () => {
        // Given - one pending article + the world the pipeline reaches out to
        const result = await job
            .seed(file('./__seeds__/one-pending-article.sql'), { database: 'db' })
            .intercept(pipeline)
            .trigger('nightly-report');

        // Then - the pipeline produced a classified, priced report
        await expect(result.table('reports', { database: 'analyticsDb' })).toMatch([
            [1, 'ELECTRONICS', 109],
        ]);
    });
});
```

## What it specifies

One question: when this job runs, what does it change? The subject is the whole job, with its handler, its services and the network it reaches.

The scheduler or the queue that starts it in production is not part of the test. A behaviour that begins with an HTTP request is an [API spec](api-specs.md), and one pure function inside the job is a [module test](module-tests.md).

## The constructor

```typescript
import { specification } from '@jterrazz/test';
import { postgres } from '@jterrazz/test/services';
// specs/job/job.specification.ts
import { afterAll } from 'vitest';

import { nightlyReport, supportDrafts } from '../../src/jobs.js';

// Hoisted, so a test can read this database after a chain that rejected
export const analyticsDb = postgres(); // → "analytics-db", init from docker/analytics-db/

export const { job, cleanup } = await specification.job({
    services: { db: postgres(), analyticsDb },
    jobs: ({ db, analyticsDb }) => [nightlyReport(db, analyticsDb), supportDrafts(db)],
});

afterAll(cleanup);
```

### Options

| Option     | What it does                                                                               |
| ---------- | ------------------------------------------------------------------------------------------ |
| `jobs`     | Required. `(services) => Job[]`, or a list. Each job has the name you give to `.trigger()` |
| `services` | What the jobs need: databases, caches, processes ([Services](../reference/services.md))    |
| `root`     | Where the project is, when the search is not enough (rule `no-redundant-root`)             |

A job receives its services through that function, so it can only use what you declared (rule `server-sees-declared-services`). There is no `server` option: a job runs in the test's own process.

## The chain

| Setup                                   | What it does                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| `.seed(file('./__seeds__/<name>.sql'))` | Fills the database before the job                                                     |
| `.intercept(stubs)`                     | Says what the outside world replies ([Stubs](../reference/stubs.md))                  |
| `.clock('2026-03-04T09:30:00Z')`        | Pins the date the job reads ([The clock](../reference/time-and-doubles.md#the-clock)) |
| `job.with({ clock })`                   | Shares an instant [across a file](../concepts/conventions.md#what-a-file-shares)      |

`.trigger(name)` runs the job. Databases are reset before each chain, so a test is one run of one job. To test what a second job does, seed what the first would have left (rules `one-terminal-action-per-chain`, `sequence-expressed-by-seeding`).

Once a test declares a stub, any other request fails it (rule `network-strict-after-first-stub`). A test with no stub at all is not guarded.

## The result

`result.table(name, { database })` is a table, compared whole with `toMatch(rows)` or `toBeEmpty()`. Always `await` it: that is what runs the query. [When to name the database](../reference/services.md#the-database-rule) depends on how many you declared.

There is nothing else to read. A job is specified by its effects, so its return value is not part of the result.

## Test a provider that fails

These paths are hard to reach with a live provider, and simple here:

```typescript
test('handles malformed model output', async () => {
    // Given - the model returns something that is not JSON
    const result = await job
        .intercept(openai.chat(), openai.malformed('not json at all'))
        .trigger('nightly-report');

    // Then - nothing half-written
    await expect(result.table('reports', { database: 'analyticsDb' })).toBeEmpty();
});

test('times out gracefully', async () => {
    // Given - a silent provider (delay longer than the job timeout)
    const result = await job
        .intercept(anthropic.messages(), anthropic.timeout())
        .trigger('support-drafts');

    // Then
    await expect(result.table('support_drafts', { database: 'db' })).toBeEmpty();
});
```

| Reply                                                                | What it stands for                                |
| -------------------------------------------------------------------- | ------------------------------------------------- |
| `openai.error(429)`, `anthropic.error(status)`, `http.error(status)` | The provider answers with an error                |
| `openai.timeout()`, `anthropic.timeout()`                            | It never answers within the job's own limit       |
| `openai.malformed('...')`                                            | It answers 200 with a body that breaks the format |

### Test a retry

The first stub that still has calls left answers. So put a limited one first, and an unlimited one behind it:

```typescript
test('retries then recovers from provider rate-limit', async () => {
    // Given - the first call is rate-limited, everything after it succeeds
    const result = await job
        .seed(file('./__seeds__/pending-articles.sql'), { database: 'db' })
        .intercept([
            { request: openai.chat(), response: openai.error(429), times: 1 },
            { request: openai.chat(), response: openai.reply({ category: 'BOOKS' }) },
        ])
        .trigger('nightly-report');

    // Then - the retry succeeded
    await expect(result.table('reports', { database: 'analyticsDb' })).toMatch([
        [1, 'BOOKS', '{{number}}'],
    ]);
});
```

`times: 1` is also what the test proves: the job retried once. Leave the last stub unlimited, or one more retry fails as an unexpected request.

### Test a crash

A job that throws rejects `.trigger()` with its own error. What it wrote before stays in the database, and you read it from the service itself, since there is no result:

```typescript
import { describe, expect, test } from 'vitest';

import { analyticsDb, job } from '../job.specification.js';

describe('crash', () => {
    test('a crashed job leaves what it wrote first', async () => {
        // Given - a job that writes one row, then throws
        const run = job.trigger('crash-after-insert');

        // Then - its error, and the row it wrote before it
        await expect(run).rejects.toThrow('crash-after-insert: boom');
        await expect(analyticsDb.query('events', ['type'])).resolves.toStrictEqual([['pre_crash']]);
    });
});
```

That is why the constructor above declares `analyticsDb` on its own line and exports it.

## Pitfalls

- **Forgetting `times` on the first stub of a sequence.** It then answers every call, and the next one is never reached.
- **Triggering two jobs in one test.** A chain has one action. Seed the state between them.
- **Dropping the `await` on a table.** The query never runs. The linter refuses it (`typescript/no-floating-promises`).

## Next

- [Stubs](../reference/stubs.md): every reply you can declare, and the order they answer in.
- [Services](../reference/services.md): the databases, and how each is prepared.
- [API specs](api-specs.md): the same tools, for what begins with a request.
