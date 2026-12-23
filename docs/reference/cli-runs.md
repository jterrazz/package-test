# CLI runs in detail

The exact terms of a CLI run: its options, its folder, its processes, a packed package, served commands, containers. [CLI specs](../guides/cli-specs.md) is the guide; come here for a precise answer.

## The options in full

- **`root`** anchors the search for a local command and the paths a run writes. It is not a root for fixtures: a fixture's path is read from the spec file. The project is found by itself when `root` is absent.
- **`defaults`** is for variables the product needs to be predictable at all, such as `TZ`, `NO_COLOR`, `LANG`, or a config folder under the test's own folder. A chain's `.env()` and a document's `env:` both win over it.
- **`transform`** normalises the output before it is compared. Colour codes are already gone, and one that only rewrites what a token covers is a lint error (rule `no-transform-duplicating-tokens`).
- **`commands`** is read by the conventions checker and never by the run. A test's subject is the leading words of its command that its own runner lists: `exec('db migrate --dry')` files under `cli/db/migrate/`. Write the list in the call, or bind it to a `const` of the runner's file. Without it, the first word is the subject.

A bare command name is looked up in the project's `node_modules/.bin/`, then in the one of the folder vitest runs from. After that the shell finds it on `PATH`.

## The working folder

Every test gets a new temp folder (`mkdtemp`). It lives in the system's temp folder, inside [the run's own](vitest-projects.md#where-a-run-writes), and is removed once the test has finished. Under `test.concurrent` it waits for the end of the run.

It is not under `.artifacts/`, because it is scratch and not something the next run reuses. It is not inside your project either: a command that walks up looking for a `package.json` would find yours.

A `file()` that names a folder, or a `directory()` that names a file, is refused with the form to write (rule `disk-named-by-relative-path-at-runtime`).

## The processes

- **The command line goes through the shell**, in every form of `.exec()`. A quoted argument behaves the same everywhere.
- **`.exec()` runs the command bare. `.exec([])` is refused**, since a sequence names at least one command.
- **A command that ends by itself takes its whole process group with it.** The group gets `SIGTERM`, then `SIGKILL` after 2 seconds, and the test waits until it is gone. A process that ignores `SIGTERM` therefore cannot outlive the run.
- **A command with `waitFor`** is ended the same way as [any declared process](services.md#process-the-one-shape-an-external-process-takes), on a match, an exit or a timeout. A match is reported as `0`, a clean exit without the pattern as `1`, and a timeout as `124`.
- **A command with `timeout` alone** runs the same way, with no pattern to wait for. It keeps its own exit code when it ends in time, and gets `124` when it does not.
- **On a system without process groups** (Windows), or when the group is already gone, only the command itself is killed.
- **`cwd` combines with a sequence and with `waitFor`.** An absolute path, one that climbs out, or a folder that is not there is refused before anything runs.
- **`NODE_OPTIONS` reaches the command on purpose.** A mutation run hands each Node process its reporter through it. A `defaults` that clears it makes every mutant read as "no test runs".

## A linked package

`.link(name)` creates a symbolic link at `<cwd>/node_modules/<name>`, after every fixture, so it replaces a package a fixture laid under that name. A name is linked once per chain.

These are refused before the command runs:

- a name no `node_modules` above the spec holds, or a `directory()` that names nothing;
- a working folder whose `node_modules`, or scope folder, is itself a symbolic link, since the link would replace the real install it points to;
- the same when it is a file.

## A packed package

`.link(name, packed())` is the one link that copies. It runs `npm pack` over the project the spec belongs to, the nearest `package.json`. Then it unpacks the tarball in `node_modules/<name>` and lays:

- a link to each package its manifest needs at run time: `dependencies`, `optionalDependencies`, and every peer that is not optional, taken from where the package is developed;
- its commands, in `node_modules/.bin/`.

Nothing else is added. What npm would place beside them is not there, so a consumer that needs `vite` under `vitest`, or `@types/node`, links each by name.

The project is packed once per test process, from what its build left in `dist/`. Under a mutation run, the sandbox's own build is packed. `packed(directory('./__fixtures__/.../'))` packs another package.

Each of these is refused before anything is deleted or laid:

- a name that is not the one in the package's manifest;
- a `directory()` that names nothing, a file, or a folder with no `package.json`;
- a manifest that is not JSON;
- a run-time dependency that no checkout above the package installed;
- a package `npm pack` cannot pack, with what npm said;
- a working folder whose `node_modules` or scope folder is a symbolic link.

**To compile against the published types**, give the fixture a `.ts` module and a `tsconfig.json`, and link the compiler beside the package: `.link('@acme/telemetry', packed()).link('tsrs').link('@types/node').exec('node_modules/tsrs/bin/tsrs -p .')`. Expect an exit of `0` and an empty output.

## Served commands

A `serve` entry of the constructor describes a server a YAML document may start: `{ command, ready, url, env }`.

- **It runs from the project root**, the nearest folder above the specification file that holds a `package.json`. In a workspace, a specification at `<repo>/apps/cli/specs/cli/` gives `<repo>/apps/cli/`, so the command reads `bun specs/harness/mcp-server.ts`. The `root` option moves it.
- **`ready` is a pattern over its output**, and its first group is the port, named or not. No `PORT` is handed to the server: it chooses one and says so.
- **`url(port)` builds the address**, and `env` names the variable each run receives it in.
- **The document's extra `KEY: value` pairs** are merged into its environment.
- **`TEST_WORKDIR` is set for every served command**: the test's folder, resolved as `{{workdir}}` is. Servers start after `fixture:` is copied, so a server can answer from files the document laid, such as `$TEST_WORKDIR/answers/dashboard/posts.json`. A document may override it: `- mcp: { TEST_WORKDIR: /elsewhere }`.

## The output subjects

`result.stdout` and `result.stderr` are `TextAccessor` values. `.text` is the output without colours and after `transform`. `.raw` is the capture as it was.

`.grep(pattern)` cuts the output into blocks separated by blank lines, and keeps the ones that match. It reads the capture before `transform`, so a pattern the transform removes still finds its block. It returns a `TextAccessor` and not a string, so it chains and compares: `expect(result.stdout.grep('users.ts')).toMatch(file('./__expected__/block.txt'))`. There is no `result.grep()`: you always say which stream.

```typescript
test('fails on unknown command with a useful error', async () => {
    // Given
    const result = await cli.exec('frobnicate');

    // Then
    expect(result.exitCode).toBe(1);
    expect(result.stderr.text).toContain("Unknown command 'frobnicate'");
    expect(result.stdout.text).toBe(''); // .text: ANSI stripped, transform applied
});

test('emits machine-readable config', async () => {
    // Given
    const result = await cli.exec('config --json');

    // Then
    expect(result.json.value).toMatchObject({ name: 'shoply' }); // read + native matcher
    expect(result.json).toMatch(file('./__expected__/config.json')); // __expected__/config.json
});

test('lints a shop and reports per-file blocks', async () => {
    // Given
    const result = await cli.fixture(directory('../../__fixtures__/base-shop/')).exec('lint');

    // Then - snapshot the whole surface; grep is the scalpel for targeted probes
    expect(result.stdout).toMatch(file('./__expected__/lint-output.txt')); // full snapshot, tokens for volatile parts
    expect(result.stdout.grep('products/ok.yaml').text).not.toContain('error'); // absence probe
});
```

## Containers

`docker: { envVar, nameLabel, testRunLabel }` is a contract with your command. It must label every container with `testRunLabel = <value of envVar>`. The runner then finds and force-removes the containers of a run (rule `containers-removed-with-the-run`).

One runner shares one run id, so a second command can act on what the first one started:

```typescript
test('destroy removes the container created in an earlier run', async () => {
    // Given - spawn then destroy: the whole runner shares one run-id scope
    await using first = await deploy.exec('deploy alpha');
    await using second = await deploy.exec('destroy alpha');

    // Then
    expect(second.exitCode).toBe(0);
    expect(second.container('alpha').exists).toBe(false);
});
```

`result.containerIds` lists the containers of the run. The constructor also hands back `docker(containerId)`, to read any container by its id, with no need for `nameLabel` ([Container subjects](assertions.md#container-subjects-docker-aware-cli)).

## Pitfalls

- **A resource two spec files share.** Files run in separate processes. A port, a container name or a database that two of them take needs a lock, taken in `__setup__/` as a file under `.artifacts/` created exclusively. Making the project serial by name does not solve it. A YAML document cannot take a lock, so a test that needs one is code.
- **A resource the product itself changes**, such as an image tag every build rewrites. No lock in the tests covers two runs of the product. Give each run its own tag, or let the product guard its own steps.
- **Mixing up `text()` and `.content`.** `text(value)` turns a string into something you can compare with a golden, with tokens. `result.file(path).content` is the text of a file the run left.
- **`@types/node` in a package that reads no Node module.** It declares none. A spec project follows its package.
- **Looking for `.spawn()`, `.project()` or `seedHandlers`.** They do not exist. `.exec()` runs, `.fixture()` copies files, `.seed()` runs SQL.
