# Keep a CLI test in its sandbox

Your command calls `kubectl`, `gh` or `docker`. This guide replaces them with small scripts that answer what you decide, so the test proves something about your command and not about the laptop it ran on.

```typescript
test('reports what the cluster holds', async () => {
    // Given - stubs first on PATH, HOME on the temp cwd: nothing can reach out
    const result = await cli
        .fixture(directory('../../__fixtures__/cluster-stub/'))
        .env({ HOME: '$WORKDIR', PATH: '$WORKDIR/bin:/usr/bin:/bin', TZ: 'UTC' })
        .exec('cluster pods');

    // Then
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(file('./__expected__/pods.txt'));
});
```

A test that reaches a real tool is not more realistic. It passes on the one machine where that tool is installed and configured, and fails everywhere else.

## Close three doors

| Setup                                               | What it closes                                                    |
| --------------------------------------------------- | ----------------------------------------------------------------- |
| `.fixture(directory('../../__fixtures__/<name>/'))` | Brings a `bin/` of replacement scripts into the working folder    |
| `.env({ PATH: '$WORKDIR/bin:/usr/bin:/bin' })`      | Puts them first, so your command finds them and not the real ones |
| `.env({ HOME: '$WORKDIR' })`                        | Moves configuration, caches and credentials to the temp folder    |

`PATH` is not rewritten for you. Pin its tail too: with your own `PATH` at the end, the real tool is reachable again.

**When your command calls `docker build`**, leave `HOME` alone. Moving it also hides Docker's plugins and git's configuration, and `docker` then prints a notice about its old builder in the middle of your output. Move only your product's own folder: `.env({ MYAPP_HOME: '$WORKDIR' })`.

## Write a replacement script

One script per command, under `bin/`:

```text
specs/__fixtures__/cluster-stub/
└── bin/
    ├── kubectl
    └── helm
```

It answers the calls it knows and refuses all others:

```bash
#!/bin/sh
# Every invocation this suite cans. Anything else is a chain reaching for an
# answer nobody wrote: fail loudly rather than improvise one.
case "$*" in
  "get pods -A -o json")
    cat <<'JSON'
{"items":[{"metadata":{"name":"api-abc12","namespace":"prod"},"status":{"phase":"Running"}}]}
JSON
    ;;
  *)
    echo "cluster-stub kubectl: unexpected invocation: $*" >&2
    exit 64
    ;;
esac
```

The last case matters as much as the first. A script that shrugs at an unknown call hands your command an empty success, and the test goes green on something nobody described.

Commit the script as executable (`chmod +x`): the copy keeps that.

### When the answer is a document

Keep the answer in a file, and let the script only choose it. Two situations then differ by a file, not by a script:

```bash
#!/bin/sh
# Route argv to the file that answers it. The ANSWERS are the fixture; this
# Script only says which one the question maps to.
answers="${0%/*}/../answers/cluster"
case "$*" in
  "get pods -A -o json") file="$answers/pods.json" ;;
  "get nodes -o json")   file="$answers/nodes.json" ;;
  *) echo "cluster-stub kubectl: unexpected invocation: $*" >&2; exit 64 ;;
esac
[ -f "$file" ] || { echo "cluster-stub kubectl: no answer file at $file" >&2; exit 64; }
cat "$file"
```

Both failures exit with 64 and say different things. No route: nobody described this call. No file: the fixture forgot its answer. So "the cluster holds nothing" is a file that says `[]`, never a missing file.

Use the simple form when the script imitates an action, such as an exit code or a banner, or answers one constant.

## One fixture per answer of the system

A cluster with things in it, an empty one and one that is down are three fixtures. They are three answers to the same question, and choosing one is choosing what the test proves. Do not add a switch to an existing script. Lay a second fixture over the first instead.

## Replace a server

When your command sends HTTP requests to an address you can configure, you need no script. [Declare a backend](cli-specs.md#declared-backend), and say what it replies in the test.

## Close the other exits

- **A command that opens a browser.** Put a replacement opener first on `PATH`, point `$BROWSER` at it, and let it write the address it was given to a file.
- **A client that reaches the network by itself.** Give it a proxy that refuses every request and names it.

## Next

- [Spec documents](spec-documents.md): use the same fixtures from a YAML session.
- [Stubs](../reference/stubs.md): describe a server's replies.
- [CLI runs in detail](../reference/cli-runs.md): the exact rules of the working folder and the processes.
