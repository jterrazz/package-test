# Hunt a flake

A test failed once and passed on the next run. This guide helps you find out why in this repository, instead of running it again.

A test is never retried here: the preset sets `retry: 0`. A retry hides a real defect, and a verdict must give the same answer twice.

## 1. Make sure the machine was free

Browser specs and the mutation run assume an idle machine. Above a load of about 8, pages time out and a mutation run stops on a test that passed a minute before. Run one gate at a time, and check the load before anything else.

## 2. Repeat the test

This runs every test of a file ten times in one process:

```bash
npm run test:repeat -- --project unit lint/self/corpus/__tests__/type-channel.test.ts
```

Name files, not a whole project. A rule test always fails on its second pass, because oxlint's `RuleTester` refuses a case it has already seen. Any other test that fails on its second pass has a defect: it leaves something behind.

## 3. Read what the browser saw

For a lost request, such as `Failed to fetch dynamically imported module`, start the browser with `--log-net-log=<file>.json`. Look for the error each aborted request carries.

That is how `ERR_NETWORK_CHANGED` was found. A container starting beside the pages changes the machine's network addresses, and Chromium then aborts the requests in flight. Component pages now run before any container ([ADR-023](https://github.com/jterrazz/package-test/blob/main/docs/decisions/023-the-component-pages-run-before-any-container-starts.md)).

## One flake is known, and not explained

In a whole run with `--coverage`, the first few component files have failed on `import('vitest-browser-react')`. The error is a SyntaxError whose token changes each time (`':'`, `'}'`, `Illegal return statement`). Later files pass.

**What was ruled out.** Fifty-two repeated runs, and a probe of every dependency the server sent, found no broken file and no change in the middle of a run. So `optimizeDeps.noDiscovery` is not the fix.

**What is suspected.** A coverage run and a plain run prepare dependencies differently, so the first of either kind after the other rebuilds the cache. The last failure, in October 2026, was a first coverage run after plain ones, and its modules carried `?v=cddaf309`, the hash of the coverage setup. Four runs prepared the same way passed. `make test` no longer measures coverage, so this now takes a coverage report between two plain runs.

**If it happens to you,** keep three things: the log, the listing of Vite's dependency cache with its `_metadata.json`, and whether another process was running in the clone.

## Check that containers are cleaned up

A leftover container can look like a flake. [Services](../reference/services.md#reused-across-runs-locally) says what a run removes. This probe proves it, after `npm run build`. It leaves three containers behind on purpose: one of a living run, one of a killed run, and one that ended.

```bash
image=redis:7-alpine
node --input-type=module -e "const { GenericContainer } = await import('testcontainers'); await new GenericContainer('$image').start(); setInterval(() => {}, 1000)" &
holder=$!
sleep 10   # until the holder's container runs
node --input-type=module -e "
const { default: setup } = await import('./dist/services.global-setup.js');
let url; await setup({ provide: (_, served) => { url = served; } }, async () => {});
await fetch(url + '/containers', { method: 'POST', body: JSON.stringify({ image: '$image', port: 6379 }) });
process.kill(process.pid, 'SIGKILL');"
docker run -d --label org.testcontainers.session-id=probe-gone "$image" true
docker ps -a --filter label=com.jterrazz.test.owner   # the killed run's redis, running
node --input-type=module -e "await (await import('./dist/services.global-setup.js')).prepareDocker()"
docker ps -a --filter label=com.jterrazz.test.owner   # empty
docker ps -a --filter label=org.testcontainers.session-id=probe-gone   # empty
kill $holder
```

The two listings after the last setup must be empty.

## Next

- [Test](test.md): what each project needs, and where a new test goes.
- [Vitest projects](../reference/vitest-projects.md#the-order-projects-run-in): why projects run in this order.
