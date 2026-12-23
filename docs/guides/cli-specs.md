# CLI specs (`specification.cli`)

Run your command the way a user does, in a fresh empty folder, and compare what it prints, how it exits and what it leaves on disk.

```typescript
test('shows help', async () => {
    // Given
    const result = await cli.exec('--help');

    // Then - full stdout snapshot; ANSI already stripped, dynamics covered by tokens
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(file('./__expected__/help.txt'));
});
```

## What it specifies

One question: given these files, this environment and these arguments, what does the command do? The subject is the built command, started as a real process. A function you import is a [module test](module-tests.md). If the process serves HTTP, test that surface as [an API](api-specs.md).

```text
 .fixture() ─┐
 .link()     ├─▶ a fresh temp folder
 .prepare() ─┘        │
 .env()  ────────▶ your command
                      │
      stdout, stderr, exit code, files
```

Most cases need no code at all. They are written as data, in a `<case>.spec.yaml` file: see [Spec documents](spec-documents.md).

## The constructor

```typescript
import { specification } from '@jterrazz/test';
// specs/cli/cli.specification.ts
import { resolve } from 'node:path';
import { afterAll } from 'vitest';

export const { cli, cleanup } = await specification.cli(
    resolve(import.meta.dirname, '../../bin/shoply.sh'),
);

afterAll(cleanup);
```

The first argument is the command, in one of two forms:

- **An absolute path** runs that file. Use it for your own command: npm links the commands of your dependencies, never your own.
- **A bare name**, such as `specification.cli('shoply')`, is looked up in `node_modules/.bin/`, then on your `PATH`.

A relative path is neither. It would be read from the test's temp folder, not from your project.

### Options

| Option         | What it does                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `services`     | Databases and caches to start; their addresses reach the command [by themselves](#auto-injected-connection-urls) |
| `defaults`     | Environment for every run: `TZ`, `NO_COLOR`, `LANG`. A test's `.env()` wins over it                              |
| `backend`      | A local server that [answers the command's requests](#declared-backend): `{ env, port? }`                        |
| `docker`       | Reads the [containers the command starts](#docker-aware-mode)                                                    |
| `env`, `serve` | Names a [YAML document](#registration-once-per-app) may use                                                      |
| `commands`     | The words your commands are made of, such as `['db', 'migrate']`, so a test is filed under `cli/db/migrate/`     |
| `transform`    | A last resort: rewrites the output before comparing, for noise no token covers                                   |
| `root`         | Where the project sits, when the search is not enough (rule `no-redundant-root`)                                 |

[CLI runs in detail](../reference/cli-runs.md#the-options-in-full) has the exact terms of each.

## The chain

### `.exec()`: run the command

`.exec(args)` is the only way to run it. With no argument, the command runs bare.

```typescript
const result = await cli.exec(); // invoke the binary with no arguments
```

A server your test started can answer the command while it runs. When the test ends, everything the command started ends with it.

#### Long-running processes: `waitFor` / `timeout`

A command that never exits, such as a dev server, resolves when a text appears:

```typescript
test('dev server boots', async () => {
    // Given - long-running: resolved on pattern match, killed at timeout otherwise
    const result = await cli
        .fixture(directory('../../__fixtures__/base-shop/'))
        .exec('dev --port 0', { waitFor: 'Listening on', timeout: 10_000 });

    // Then
    expect(result.stdout.text).toContain('Listening on');
});
```

`waitFor` watches both output streams. When the pattern appears, the process is stopped and the result carries exit code `0`. When it never comes, the process is killed after `timeout` (10 seconds by default) and exits with `124`. If the process exits first, the result carries a non-zero code.

#### `cwd`: a folder of the working directory

`.exec('build', { cwd: 'packages/site' })` runs the command in a folder your fixture laid. The path is relative to the working folder and may not leave it. The result still reads the whole folder: `result.file('packages/site/out.txt')`.

#### Sequences: array form

```typescript
test('build then start chain stops at first failure', async () => {
    // Given - a sequence in the SAME working directory
    const result = await cli
        .fixture(directory('../../__fixtures__/base-shop/'))
        .exec(['build', 'start --check']);

    // Then
    expect(result.exitCode).toBe(0);
});
```

The commands run one after the other in the same folder, and stop at the first failure. The result is the last command's, and the test is filed under it; the ones before are the Given. An empty list is refused, and a sequence takes no `waitFor` or `timeout`.

### Files the command finds

Every test starts in an empty folder. Two verbs fill the ground, and they never mix (rule `seeds-are-sql`):

| Setup                                              | What it does                                               |
| -------------------------------------------------- | ---------------------------------------------------------- |
| `.fixture(directory('./__fixtures__/base-shop/'))` | Spreads the content of that folder into the working folder |
| `.fixture(file('./__fixtures__/config.toml'))`     | Copies that one file                                       |
| `.seed(file('./__seeds__/users.sql'))`             | Runs SQL in a service's database                           |

```typescript
// specs/cli/deploy/__fixtures__/two-shops/  ← committed, shaped like the target cwd
//   shoply.yaml
//   shops/alpha/config.yaml
//   shops/beta/config.yaml

test('deploys from a shaped workspace', async () => {
    // Given - the tree is spread into the cwd; layering a second fixture would
    // overwrite matching files (last write wins)
    const result = await cli.fixture(directory('./__fixtures__/two-shops/')).exec('deploy alpha');

    // Then
    expect(result.exitCode).toBe(0);
});
```

A second `.fixture()` lays its files over the first. Your own fixture folders are never written to.

#### File state is the shape of a fixture tree

<a id="working-directory-semantics"></a>

Want the project one level down? Give the fixture that shape. There is no option for it, because a tree you can read says more than a transformation.

A fixture sits beside the one test that reads it. When several share it, it moves to the lowest folder they share ([why](../concepts/conventions.md#the-naming-recap)).

### `.link()`: a package the working directory resolves

A fixture holds no `node_modules`, since git does not track one. When the command must find a package, `.link()` puts it there:

| Call                                                   | What the command finds                             |
| ------------------------------------------------------ | -------------------------------------------------- |
| `.link('@acme/sdk')`                                   | The package your project installed                 |
| `.link('@acme/sdk', directory('./__fixtures__/sdk/'))` | The package that folder holds: a broken or old one |
| `.link('@acme/sdk', packed())`                         | Your own package, as a user would install it       |

```typescript
test('loads the plugin the project installed', async () => {
    // Given - a project fixture, and the plugin it imports linked into its node_modules
    const result = await cli
        .fixture(directory('./__fixtures__/shop/'))
        .link('@acme/sdk')
        .exec('check');

    // Then
    expect(result.exitCode).toBe(0);
});
```

### A package specified from its artefact

A library that passes its tests can still be broken once published: a file left out of `files`, an `exports` entry forgotten, a dependency in the wrong list. `packed()` finds those. It runs `npm pack` and installs the result, so the test meets what a user meets:

```typescript
test('a consumer loads the published entry', async () => {
    // Given - a consumer module importing the package by its published name
    const result = await cli
        .fixture(directory('./__fixtures__/consumer/'))
        .link('@acme/telemetry', packed())
        .exec('consumer.mjs');

    // Then
    expect(result.exitCode).toBe(0);
});
```

The build must run first, since the tarball holds what is in `dist/`. What the install contains, what it refuses, and how to compile against the published types are in [CLI runs in detail](../reference/cli-runs.md#a-packed-package).

### `.prepare()`: what no fixture can carry

Some state cannot live in git: a `.git` folder, an empty folder, a file your `.gitignore` excludes. A step creates it, once every fixture and link is in place:

```typescript
test('refuses a tracked build artefact', async () => {
    // Given - a project, made a repository whose index holds a buildinfo its .gitignore excludes
    const result = await cli
        .fixture(directory('./__fixtures__/project/'))
        .prepare((workdir) => {
            writeFileSync(join(workdir, 'tsconfig.tsbuildinfo'), '{}\n');
            execFileSync('git', ['init', '--quiet'], { cwd: workdir });
            execFileSync('git', ['add', '--force', 'tsconfig.tsbuildinfo'], { cwd: workdir });
        })
        .exec('check');

    // Then
    expect(result.exitCode).toBe(1);
});
```

Steps run in order and may be async. One that throws fails the test before the command runs. A file that a fixture could hold belongs in the fixture, where a reader sees it.

### `.env()`: child process environment

```typescript
test('isolates HOME per spec', async () => {
    // Given - HOME on the temp cwd, TZ pinned, stray variable removed
    const result = await cli
        .env({ HOME: '$WORKDIR', TZ: 'UTC', SHOPLY_TOKEN: null })
        .exec('login --offline');

    // Then
    expect(result.file('.shoply/credentials').exists).toBe(true);
});
```

- `'$WORKDIR'` becomes the test's temp folder.
- `null` removes a variable, so nothing leaks in from your own shell.
- Several `.env()` calls merge, and the last one wins. `cli.with({ env })` shares an environment [across a file](../concepts/conventions.md#what-a-file-shares).

#### Auto-injected connection URLs

With `services`, the command receives the address of each one. `db:` gives `DB_URL`, and `analyticsDb:` gives `ANALYTICS_DB_URL`. When there is exactly one SQL database, `DATABASE_URL` is set too; with exactly one redis, `REDIS_URL`.

```typescript
// One SQL database → DATABASE_URL and DB_URL both injected, no database: option (rule `database-named-only-when-several`)
export const { cli: migrateCli, cleanup } = await specification.cli('shoply-migrate', {
    services: { db: postgres() },
});

test('migrates a legacy schema', async () => {
    // Given - DATABASE_URL / DB_URL injected automatically into the child env
    const result = await migrateCli.seed(file('./__seeds__/legacy-schema.sql')).exec('up');

    // Then
    expect(result.exitCode).toBe(0);
    await expect(result.table('schema_migrations')).toMatch([['20260716']]);
});
```

Do not declare again what is already there ([`no-redundant-service-url`](../reference/linting.md#no-redundant-service-url) refuses it).

### Nothing real is reached

A test that calls the `kubectl` installed on your laptop proves something about your laptop. [Keep a CLI test in its sandbox](cli-sandbox.md) shows how to replace the tools your command calls.

#### Declared backend

A command that sends requests to an address you can configure gets a local server instead. Declare it once, `specification.cli(bin, { backend: { env: 'INGEST_URL' } })`, then say what it replies:

```typescript
const result = await cli
    .intercept(http.post('/ingest'), http.json({ accepted: true }))
    .exec('report --daily');

expect(result.requests.map(({ body }) => body)).toStrictEqual([{ report: 'daily' }]);
```

Each run finds the server's address in `INGEST_URL`, so a stub names a path and no host. A request no stub matches is answered 501 and fails the run. `result.requests` lists what this run sent, in order, each as `{ body, headers, method, url }`. A library with its host written in its code cannot be redirected this way.

## The result

| Member                           | What it gives you                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| `result.exitCode`                | The exit code                                                                       |
| `result.stdout`, `result.stderr` | The output, without colour codes; `.text` is a string, `.raw` the untouched capture |
| `result.json`                    | The standard output, parsed; `.value` is the object                                 |
| `result.file(path)`              | One file: `.exists`, `.content`                                                     |
| `result.directory(name)`         | A folder, compared with `toMatch(directory('./__expected__/<name>/'))`              |
| `result.filesystem`              | The whole working folder; `.files()` lists it                                       |
| `result.table(name)`             | A table of a declared database                                                      |
| `result.requests`                | What the command sent to its declared backend                                       |

```typescript
test('scaffolds a new shop', async () => {
    // Given - empty cwd (every spec = fresh mkdtemp)
    const result = await cli.exec('create my-shop');

    // Then - precise files...
    expect(result.exitCode).toBe(0);
    expect(result.file('my-shop/shoply.yaml').exists).toBe(true);
    expect(result.file('my-shop/shoply.yaml').content).toContain('name: my-shop');
    expect(result.file('my-shop/.env').exists).toBe(false);

    // ...or a tree snapshot (structured added/removed/changed diff)
    await expect(result.directory('my-shop')).toMatch(directory('./__expected__/shop-scaffold/'));
});
```

Compare the whole output, one small project per case, rather than a handful of fragments. `TEST_UPDATE=1` writes it, with tokens such as `{{duration}}` and `{{workdir}}` for what moves. Keep `.grep()` for a targeted check: it returns the blocks of output that match, and can be compared or searched again. When a fragment is the right check is [for review](../reference/spec-tree.md#when-a-partial-check-is-legitimate).

[Assertions](../reference/assertions.md) has every matcher.

## More that only a CLI has

### Registration: once per app

A YAML document names its environment and servers by a word. The words are defined once, in the constructor:

```typescript
// apps/cli/specs/cli/cli.specification.ts, in a workspace
export const { cli, cleanup } = await specification.cli(bin, {
    env: {
        frozen: { HOME: '$WORKDIR', TZ: 'UTC' },
    },
    serve: {
        mcp: {
            // Relative to apps/cli/, the project root, not the repo root
            command: 'bun specs/harness/mcp-server.ts',
            env: 'SHOPLY_MCP_ORIGIN',
            ready: /listening on port (?<port>\d+)/,
            url: (port) => `http://127.0.0.1:${port}/mcp`,
        },
    },
});
```

A served command runs from the project root, the nearest folder with a `package.json`, and not from the repository root of a workspace. `ready` finds the port in its output, as the first group of the pattern. `url` builds the address, and `env` is the variable your command reads it from. [The full terms](../reference/cli-runs.md#served-commands) include how a served command reads the test's files.

### Docker-aware mode

When your command starts containers, the test can read them and clean them up. Your command must put one label on every container it creates, with the value it finds in a variable:

```typescript
export const {
    cli: deploy,
    cleanup,
    docker,
} = await specification.cli('shoply', {
    docker: {
        envVar: 'SHOPLY_TEST_RUN', // run id injected into the child env
        nameLabel: 'dev.shoply.shop.name', // label used as the .container(name) key
        testRunLabel: 'dev.shoply.test.run', // label the CLI must put on every container
    },
});
```

Bind each result with `await using`. The containers are then removed when the test ends, whatever happens (rule `docker-exec-bound-with-await-using`):

```typescript
test('deploy spawns a labelled container', async () => {
    // Given - await using ⇒ containers force-removed at scope exit (rule `docker-exec-bound-with-await-using`)
    await using result = await deploy
        .fixture(directory('../../__fixtures__/two-shops/'))
        .exec('deploy alpha');

    // Then - lazy access (zero Docker calls if you never touch .container)
    const shop = result.container('alpha');
    expect(shop.exists).toBe(true);
    await expect(shop).toBeRunning();

    // Reads INSIDE the container, same vocabulary as on the host
    expect(shop.file('/app/shoply.yaml').content).toContain('name: alpha');
    const inside = await shop.exec('ls /app');
    expect(inside.stdout.text).toContain('shoply.yaml');
    expect(shop.stdout.text).toContain('shop ready'); // container logs

    // Absent ≠ crash
    expect(result.container('nope').exists).toBe(false);
    expect(result.containerIds).toHaveLength(1);
});
```

With no Docker daemon, the specification refuses to start: reading containers and seeing none would pass on nothing. [Every read on a container](../reference/assertions.md#container-subjects-docker-aware-cli) is in Assertions.

## Pitfalls

- **A bare fixture name.** `directory('shop/')` does not compile. Spell the path from the test: `./__fixtures__/shop/` (rule `disk-named-by-relative-path`).
- **Leaving out the extension** in `file('./__expected__/help')`. It is part of the path. A folder ends in `/`.
- **Reading the first command of a sequence.** The result is the last one's. A test that must read an earlier step runs it on its own.
- **Starting a server in one command and calling it in the next.** The server may not be ready. Use `waitFor`.
- **Building `node_modules` by hand.** `.link()` already does it.
- **Testing `dist/index.js` without building.** Make the test command depend on the build.
- **Comparing absolute paths or colours.** Colours are already removed. Paths are `{{workdir}}`, and dates `{{iso8601}}`.

More traps, on shared resources and browsers, are in [CLI runs in detail](../reference/cli-runs.md#pitfalls).

## Next

- [Spec documents](spec-documents.md): write the same tests as data.
- [Keep a CLI test in its sandbox](cli-sandbox.md): replace the tools and servers your command calls.
- [Assertions](../reference/assertions.md): how each result is compared.
