# Services

The real things your tests start: databases, caches and other programs. You name each one, and the framework starts it, prepares it, keeps the tests apart, and stops it.

```typescript
export const { api, cleanup } = await specification.api({
    services: {
        db: postgres(), // → reported as "db", init from docker/db/
        analyticsDb: postgres(), // → "analytics-db", init from docker/analytics-db/
        cache: redis(), // → "cache"
    },
    server: ({ db, analyticsDb, cache }) =>
        createApp({
            databaseUrl: db.connectionString,
            analyticsDatabaseUrl: analyticsDb.connectionString,
            redisUrl: cache.connectionString,
        }),
});
```

## Service factories

```typescript
import { postgres, process, redis, sqlite } from '@jterrazz/test/services';
```

| Factory      | What starts                    | Options                                                       | `connectionString`                    |
| ------------ | ------------------------------ | ------------------------------------------------------------- | ------------------------------------- |
| `postgres()` | A Docker container             | `image`, `env`                                                | `postgresql://user:pass@host:port/db` |
| `redis()`    | A Docker container             | `image`                                                       | `redis://host:port`                   |
| `sqlite()`   | A file, copied for each worker | `init` or `prismaSchema`                                      | `file:/.../<name>.sqlite`             |
| `process()`  | A program of yours             | `command`, `ready`, `port`, `cwd`, `env`, `before`, `timeout` | `http://127.0.0.1:port`               |

Import them, and their types, from `@jterrazz/test/services` (rule `service-or-stub-from-its-subpath`). Every option has a default.

**You install only the drivers you use.** `postgres()` needs `testcontainers` and `pg`, `redis()` needs `testcontainers` and `redis`, `sqlite()` needs `better-sqlite3`, and `process()` needs nothing. When one is missing, the error names it and gives the install command for your package manager. Under pnpm, it also gives the `onlyBuiltDependencies` line ([What to install](../start/set-up-a-project.md#what-to-install)).

**The default images never move.** They are `postgres:17-alpine` and `redis:7-alpine`, each fixed to the exact bytes by its digest, in `src/services/containers/service-images.ts`. A plain tag would change under your tests.

**A test Postgres is fast because it may lose its data.** Its files are in memory (`tmpfs`), and `fsync`, `synchronous_commit` and `full_page_writes` are off. A handle states this as `containerOptions`, a `command` and `tmpfs` mounts, and one you write yourself may state them too.

## The services record: three jobs for one key

The key you choose, such as `analyticsDb`, is the only name a service has:

1. **You target it by that name.** `result.table('events', { database: 'analyticsDb' })`. A typo does not compile.
2. **Your app receives it by that name.** `server` and `jobs` get the same record, typed, once everything has started (rule `server-sees-declared-services`).
3. **It names the folder of its script**, in kebab-case: `docker/analytics-db/init.sql`. The startup report uses `analytics-db` too.

In a CLI test, the key also names a variable. `analyticsDb` gives your program `ANALYTICS_DB_URL`. `DATABASE_URL` and `REDIS_URL` are set as well when only one service could be meant (rule `service-urls-injected`, [the details](../guides/cli-specs.md#auto-injected-connection-urls)).

### The `database:` rule

With one database, never write `database:`. With two or more, always write it, on every `.seed()` and `.table()`:

```typescript
// one database → no database: anywhere
await migrateCli.seed(file('./__seeds__/legacy-schema.sql')).exec('up');
await expect(result.table('schema_migrations')).toMatch([...]);

// two databases → database: everywhere
await api.seed(file('./__seeds__/catalog.sql'), { database: 'db' }).request(file('./__requests__/new-order.http'));
await expect(result.table('events', { database: 'analyticsDb' })).toMatch([...]);
```

Anything else is refused: an option that is there only sometimes makes you wonder what it means when it is not. So is a `.seed()` with no database at all, or a name that is not in the record.

Only SQL databases count. One Postgres and one Redis are one database, so `database:` stays out (rule `database-named-only-when-several`).

## `docker/<service>/init.sql`

The schema of a Postgres service. Put it in the folder named after its key:

```text
docker/
├── db/
│   └── init.sql
└── analytics-db/
    └── init.sql
```

- **It runs once per container.** It builds a template database, and each worker then takes a full copy. One worker builds while the others wait.
- **A script that fails** leaves no template behind, and the error names the script.
- **With one database**, `docker/postgres/init.sql` works too, when nothing sits under the service's own name.

There is no second description of your stack to keep in step. `redis()` takes no script, and `sqlite()` has [its own options](#sqlite-without-docker).

## `process()`: the one shape an external process takes

A development server, an API your site calls, a bundler: each is a command, a way to know it is ready, and an end. `process()` covers all of them, and always stops what it started.

```typescript
import { specification } from '@jterrazz/test';
import { postgres, process } from '@jterrazz/test/services';

const api = process({
    before: 'make build',
    command: 'bin/server web --port $PORT',
    env: ({ db }) => ({ DATABASE_URL: db.connectionString }),
    ready: '/health',
});

export const { cleanup, website } = await specification.website({
    server: (services) =>
        process({
            command: 'next dev',
            env: { NEXT_PUBLIC_API_URL: services.api.connectionString },
        }),
    services: { api, db: postgres() },
});
```

| Option    | What it does                                                                                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `command` | The shell command that starts it. It receives its port as `PORT`                                                                                                                       |
| `ready`   | A path asked until it answers (default `/`), or a pattern over the output whose one group captures the port                                                                            |
| `port`    | A fixed port, instead of a free one                                                                                                                                                    |
| `cwd`     | Its folder, from the project root, or a function returning one, called at each start (once per file)                                                                                   |
| `env`     | Its variables: an object, or a function of the services started beside it                                                                                                              |
| `before`  | A command run first, with the same `env`, such as a build or a migration. It must exit with 0. It runs once per evaluation of the specification file, so once per test file by default |
| `timeout` | How long to wait until it is ready, in milliseconds (default 30,000)                                                                                                                   |

The type is `ProcessOptions`. A process starts after the databases, so it can receive their addresses.

**Read its address once it has started.** `url` read while you declare it is refused. Use a function: `env: (services) => ...`, `server: (services) => ...`.

### Its port

A free port is drawn between 10000 and 32767, below the range systems hand out on their own. It stays reserved until the process stops, for every run on the machine, so parallel files never share one. After 64 tries with no free port, the start is refused.

A fixed `port` is refused before the command runs when something already answers on it, on `127.0.0.1` or `::1`, or when another run holds it. A server that cannot bind it (`EADDRINUSE`) is refused too, and the error names the option.

### When it counts as ready

Any status on the `ready` path will do, once the answer is proved to come from your server. On Linux and macOS, that means every listener of the port belongs to the command's own process group. Another program on that port is refused by name, and never read as ready.

A server that rightly runs outside that group announces its port instead, with a `ready` pattern. For example, a bundler: `process({ command: 'expo start', ready: /Metro waiting on .*:(\d+)/ })`.

### How it ends

The whole process group receives `SIGTERM`, then `SIGKILL` after 2 seconds. What the command started dies with it. If the run itself is killed, a watchdog outside the group does the same on Linux and macOS.

A site's server, a document's services and the Appium server end the same way. Appium also owns the [WebDriverAgent](mobile-runs.md#the-appium-server) it starts.

### A label unique to the run

Every process of a specification receives `TEST_RUN_ID`. It is one value per evaluation of the specification file, so two test files get two. Use it instead of `Date.now()` or `Math.random()`, which rule `no-sampled-value-in-expectation` refuses in an expected value.

## SQLite without Docker

```typescript
export const { cli, cleanup } = await specification.cli('shoply', {
    services: {
        db: sqlite({ init: './schema.sql' }), // schema from a SQL file
        // or: db: sqlite({ prismaSchema: './prisma/schema.prisma' })
    },
});
```

The schema comes from a SQL file, or from Prisma. It is built once, then copied for each worker. `.seed()` and `result.table()` work as with Postgres.

**Paths start from the folder vitest runs in**, usually the project root, and not from the specification file. They name your app's own schema, so they are plain strings and not `file()`.

`prismaSchema` runs `npx prisma db push --force-reset --schema <absolute path>`. With neither option, the same command runs without `--schema`, and Prisma finds the schema itself, for example through your `prisma.config.ts`.

### Where the template lives

In `<root>/.artifacts/vitest/sqlite/template-<sha8>.sqlite`, so two checkouts never share one. The name depends on the kind of schema, its path and its content: edit the schema, and the next run builds a new template. Delete that folder to force a rebuild.

### One worker builds, the others wait

A lock beside the template lets one worker build while the others wait. The file is built elsewhere and then renamed into place, so nobody reads a half-built one. A lock untouched for two minutes belongs to a worker that died, and is broken.

## How tests are kept apart

### Per-worker isolation

Test files run in parallel, and nothing is shared between workers. You configure nothing:

| Service      | Each worker gets                                             |
| ------------ | ------------------------------------------------------------ |
| `postgres()` | A database of its own, copied from the template              |
| `redis()`    | A database index of its own for each service, empty at first |
| `sqlite()`   | A file of its own                                            |

`connectionString` already points there. A client opened on the container's bare address reaches a database that no test uses and no reset empties.

**Every chain starts empty** (rule `sequence-expressed-by-seeding`). Tables are truncated and generated ids start again at 1, so you may write an id in a test.

A Redis container has 256 indexes: `0` for itself, then four per worker. So it serves workers 1 to 63 with four Redis services each. Worker `w` takes `4w − 3` to `4w`, and a process outside vitest shares the first worker's. A fifth service or a worker past 63 is refused before it connects.

### One container per run

A container starts once for the whole run, in the `api()`, `job()` and `integration()` projects. The first file that needs it starts it, every other file reuses it, and the last project stops it.

Two services that ask for the same thing share one container: same image, port, environment and options. So `db: postgres()` and `analyticsDb: postgres()` are one server, with a database each. Two `redis()` are one server too, and emptying one never touches the other.

**Other projects do not share.** Under `cli()`, `website()`, `mobile()` or a project written by hand, each declared service starts its own container and stops with the file. Two versions of this package in one workspace do not share either.

Images are pulled in the background, so the first file waits at most once. When Docker does not answer, each file that needs a service fails with one sentence that says so. A project with no such file never needs Docker.

### Reused across runs, locally

`TESTCONTAINERS_REUSE_ENABLE=true` keeps the containers between runs, with their templates ready. It is off by default, and always off in CI. Use it for one run at a time: two at once would drop each other's databases.

## What is left behind, and what removes it

A run removes its containers when it ends. A run that was killed cannot, so two things do it later:

- **The reaper of testcontainers**, once every run that shares it has ended. With parallel runs, that can take hours.
- **A sweep**, each time a run with services starts. It removes a container whose owner is dead: the label `com.jterrazz.test.owner=<host>:<pid>` names a process of this machine that no longer answers. It also removes a stopped container whose testcontainers session no reaper holds, whoever started it.

Nothing sweeps at the end of a run, so leftovers stay until the next one starts. The sweep removes only what it can prove is dead. On macOS the host name follows the network, so a container labelled under an earlier name is left alone.

### Cleaning up leftover containers

Every container carries `com.jterrazz.test=true`. Reused ones also carry `com.jterrazz.test.reuse=true`, and only you remove those:

```bash
docker ps -a --filter label=com.jterrazz.test=true
docker rm -f $(docker ps -aq --filter label=com.jterrazz.test.reuse=true)
```

## Root auto-discovery

The project root is the nearest folder with a `package.json`, going up from the specification file. In a workspace, the member wins over the repository. A `package.json` that git ignores does not count.

`root` overrides it, for a sample project kept elsewhere. Giving the folder that would be found anyway is refused (rule `no-redundant-root`).

## Pitfalls

- **Importing `process` in a file that reads `process.env`.** The factory hides Node's own `process`. Rename it, `import { process as service } from '@jterrazz/test/services'`, or read `env` from `node:process`.
- **Naming the folder `docker/analyticsDb/`.** It is the kebab-case form, `docker/analytics-db/`.
- **Trusting a green local run for `prismaSchema`.** The template is kept, so a broken schema path shows only on a new clone. Delete `.artifacts/vitest/sqlite/` to try.
