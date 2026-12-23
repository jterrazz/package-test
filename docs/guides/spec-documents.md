# Spec documents (`<case>.spec.yaml`)

Write a terminal session as a YAML file: the commands, and what each printed. The file is the test, and there is no code to write.

```yaml
description: refuses to guess when it is run outside the checkout
fixture: ../../__fixtures__/repositories-stub/
env:
    - frozen
    - SHOPLY_ORIGIN=http://127.0.0.1:9
serve:
    - mcp: { MCP_STUB_WITHHOLD: get-article }

runs:
    - command: repositories
      exit: 1
      stderr: |
          Error: no directory with home/ and apps/ above the current directory
          Hint: run inside the shoply checkout
    - command: repositories --json
      exit: 0
      stdout: |
          {
              "data": []
          }
```

Save it as `specs/cli/<domain>/<case>.spec.yaml`. The `cli` project finds it and runs it, with `description` as the title.

This is a [CLI spec](cli-specs.md) in another form: `fixture:` is `.fixture()`, and a run is `.exec()`. Only commands can be written this way. An API or a job test is TypeScript.

## One file, one test

A file never holds several cases. It has no `cases:`, no `extends:` and no `kind:`, because a reader would then have to look elsewhere for what the test starts from.

To share a starting point, give `fixture:` a list. It is applied in order, and both parts stay visible: `fixture: [../../__fixtures__/shop/, ./__fixtures__/sold-out/]`.

**The whole session is compared:** each exit code, both outputs character by character, and the files you name.

## What the session starts from

| Key        | Takes                                | What it does                                                                                  |
| ---------- | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `fixture:` | A path, or a list                    | Copies a folder's content (`./__fixtures__/shop/`) or one file (`./__fixtures__/config.toml`) |
| `env:`     | A word or `KEY=value`, or a list     | Sets variables. A word names a set you registered. `$WORKDIR` works in a value                |
| `serve:`   | A name, a list, or `- name: { ... }` | Starts a server you registered. The mapping adds variables to it                              |

A server starts once per file, before the first run. The names that `env:` and `serve:` use are [registered in `specification.cli()`](cli-specs.md#registration-once-per-app).

## The runs

At least one. They run in order, in one folder. A command that fails does not stop the session, since its exit code is part of what you state.

| Key        | Takes               | What it does                                                                      |
| ---------- | ------------------- | --------------------------------------------------------------------------------- |
| `command:` | Required            | The arguments after your program, as in `.exec('...')`. Quotes work as in a shell |
| `exit:`    | Required, a number  | The exit code                                                                     |
| `stdout:`  | Text                | The exact output. Left out, it must be empty                                      |
| `stderr:`  | Text                | The exact error output. Left out, it must be empty                                |
| `stdin:`   | Text                | What the command reads. It never gets a terminal                                  |
| `timeout:` | Milliseconds        | Stops the command and everything it started, with exit code 124                   |
| `waitFor:` | Text, last run only | Ends the run as soon as this text appears, for a program that keeps going         |
| `files:`   | A mapping           | Checks files as this run left them                                                |

**Each run is judged when it ends.** The first one that disagrees stops the session: what comes after would only be a consequence.

**`|` keeps the last newline, and `|-` drops it.** Output that ends with a newline is written `|`.

### `files:`: what the run left behind

A key is a path inside the working folder. A value is one of four forms:

```yaml
files:
    .spwn/agent.yaml: { contains: 'name: bot' } # one needle, or a list of them
    out/report.txt:
        equals: | # exact text, block scalar allowed
            ok
    .spwn/lock: absent # nothing at that path
    out/src: exists # something at that path
```

Each run checks the files as it left them, so one file can be absent, then present:

```yaml
description: the lock appears with the first apply and is released by the second
runs:
    - command: status
      exit: 0
      files:
          .spwn/lock: absent
    - command: apply --hold
      exit: 0
      files:
          .spwn/lock: { contains: 'pid: {{int}}' }
```

### Tokens

They work in `stdout`, `stderr` and `files:`, such as `{ contains: 'wrote {{path}}' }`. They do not work in `description`, `command` or `stdin`, which are not compared ([every token](../reference/tokens.md)).

## Paths

Write a path from the document, in full (`./...` or `../...`). It follows the same four rules as `file()` in code:

- **It names `__fixtures__/`.** Any other folder is refused, on its line (`document-follows-its-grammar`).
- **It stays close.** It may only reach a folder above it, or the shared `<specs>/__fixtures__/` (`no-reach-into-sibling-ground`).
- **It exists**, git does not ignore it, and it ends with `/` when it is a folder (`named-path-exists`).
- **It counts as a use.** A fixture that only documents name is not reported as unused (`no-unused-ground`, `ground-shared-or-inline`).

## The schema and the format

Your editor can complete and check a document. Add this first line:

```yaml
# yaml-language-server: $schema=./node_modules/@jterrazz/test/schema/spec.schema.json
```

The schema is also published as `@jterrazz/test/schema`. It is generated from the same tables the runner reads. One thing it cannot check: that `waitFor:` is on the last run.

Keys have one order, and outputs are written as blocks. `typescript fix` puts a document in that form, and a check fails until it is:

- **At the top:** `description`, `fixture`, `env`, `serve`, `runs`.
- **In a run:** `command`, `stdin`, `timeout`, `waitFor`, `exit`, `stdout`, `stderr`, `files`.

## Three ways to run one

| Way         | Use it when                                         |
| ----------- | --------------------------------------------------- |
| The project | The document is the test. This is the normal case   |
| From a spec | The document is right, and one check needs code     |
| Only code   | [The format cannot say it](#when-to-reach-for-code) |

### Choose which documents are collected

The `cli` project has a `literate` option:

| `literate`                 | Collects                                                                  |
| -------------------------- | ------------------------------------------------------------------------- |
| Left out                   | Every `specs/cli/**/*.spec.yaml`, with `./specs/cli/cli.specification.ts` |
| `{ runner: './other.ts' }` | The same documents, with another runner                                   |
| `{ include: [...] }`       | Only what matches                                                         |
| `false`                    | None                                                                      |

A repository with several runners names one, since a guess could test the wrong program. In a config of your own, `literate()` from `@jterrazz/test/vitest` is the plugin that does this.

### Run one from a spec

`cli.run()` runs the document and gives you the last run's result:

```typescript
test('scaffolds a shop and leaves the tree we expect', async () => {
    // Given - the whole session, stated in the document
    const result = await cli.run(file('./scaffold.spec.yaml'));

    // Then - one assertion the format has no vocabulary for
    await expect(result.directory('my-shop')).toMatch(directory('./__expected__/shop-scaffold/'));
});
```

It also serves a document the project does not collect, such as one generated during the test. `{ frozen: true }` protects it from `TEST_UPDATE=1`.

## Failure and update

A failure shows the description, the command, what differed, and the line to open in the document. Lines that matched, tokens included, are shown as equal.

`TEST_UPDATE=1` rewrites `exit`, `stdout` and `stderr`, and nothing else. Your commands, your `files:`, your comments and your key order stay. A token stays where the new line still matches it ([update mode](../reference/tokens.md#update-mode-tokens-are-preserved)).

## When to reach for code

The format tells one straight story. Write TypeScript when you need:

- a loop, a computed value, or a comparison between two runs;
- containers: `await using`, `result.container(name)`;
- several commands at the same time;
- another program than yours, such as a `git` call;
- `result.json`, compared as data;
- to test that the chain itself refuses something.

## Pitfalls

- **Putting a document under `__expected__/`.** It is a test, not an expected file. It sits with the other tests (`no-document-in-ground`).
- **Writing an output in quotes.** `"a\nb\n"` shows no readable diff. `typescript fix` rewrites it as a block.
- **Naming your program in `command:`.** It would receive its own name as its first argument.

## Next

- [CLI specs](cli-specs.md): the same sessions in TypeScript, and how to register servers and variables.
- [Tokens](../reference/tokens.md): stand for a path, a date or an id that changes.
