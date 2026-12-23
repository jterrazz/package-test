# Deployed API specs

Test an API at the address your users reach: a preview your CI just shipped, a public host, a closed port, a certificate about to expire. It is the same `specification.api`, given a `url` instead of a `server`.

```typescript
// specs/api/deployed.specification.ts
import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

export const { api, cleanup } = await specification.api({
    url: process.env.DEPLOYED_URL ?? 'https://preview.site.example',
});

afterAll(cleanup);
```

```typescript
test('the certificate covers the host with a month to spare', async () => {
    // Given - the public host
    const result = await api.get('https://site.example/');

    // Then - the answer, and the certificate it came over
    expect(result.response).toMatch('HTTP/1.1 200 OK');
    expect(result.tls?.covers('site.example')).toBe(true);
    expect(result.tls?.daysRemaining).toBeGreaterThanOrEqual(30);
});
```

Answers are compared as they are [in the test process](api-specs.md): whole, with tokens, listed headers only. Nothing is started and nothing is installed: requests go through Node's own `http`, `https` and `tls`. `cleanup` releases nothing here, and still goes to `afterAll` as everywhere.

## Keep it to what only the network shows

A field of the JSON your handler builds is the app's logic. Prove it in the test process, where the database and the clock are yours. Against a `url`, test what the edge decides: that the host answers, redirects, refuses, or presents the right certificate.

That is why a deployed chain offers less:

| Offered                                                    | Not offered, by the type and at run time                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| `.get(target)`, `.request(<.http text> \| file(...))`      | `.post()`, `.put()`, `.delete()`: write any other request whole           |
| `.headers()`, `api.with({ headers })`, `.connect(address)` | `.seed()`, `.intercept()`, `.clock()`: its database and clock are its own |
| `result.response`, `result.tls`                            | `result.table()`, `result.file()`, `result.directory()`                   |

It has no route coverage either, since a deployed API shows no table of its routes.

## Options

| Option            | Default                        | What it does                                                         |
| ----------------- | ------------------------------ | -------------------------------------------------------------------- |
| `timeout`         | `5000`                         | Milliseconds one request may take, from connection to last byte      |
| `insecure`        | `false`                        | Accepts a certificate the check refuses; `result.tls` still says why |
| `ca`              | none                           | A certificate authority to trust as well: its PEM text, not a path   |
| `recordedHeaders` | `['content-type', 'location']` | The headers update mode writes into a golden that lists none yet     |

A private authority is read by the specification file: `ca: readFileSync(new URL('__fixtures__/ca.pem', import.meta.url), 'utf8')`.

## The target

A request names a full URL, or a path read from `url`. The path of `url` is kept: with `https://site.example/app`, `/health` is `https://site.example/app/health`. So one specification reaches every host of a platform. Another scheme is refused. A request written as `.http` text names its URL on the first line, whole or as a path.

A redirect is the answer, never followed:

```typescript
test('a moved page answers its redirect, never followed', async () => {
    // Given - the address of the page before the move
    const result = await api.get('/blog');

    // Then - the 301 itself, and where it points
    expect(result.response).toMatch(`
        HTTP/1.1 301 Moved Permanently
        location: https://site.example/articles
    `);
});
```

Every request carries `user-agent: @jterrazz/test`, unless a header replaces it. `HTTPS_PROXY` is not read: a request goes where its URL says.

### Setup: `.connect()`

Reach one machine under the name it serves. `.connect(address)` opens the socket somewhere else and keeps the URL's host, so the certificate is still checked against that name. It is curl's `--connect-to`:

```typescript
test("the node's NodePort serves the public host itself", async () => {
    // Given - the public URL, its socket opened on the node
    const result = await api.connect('192.0.2.7:30443').get('https://site.example/health');

    // Then - the same answer the edge gives
    expect(result.response).toMatch(`
        HTTP/1.1 200 OK
        content-type: application/json

        {"status": "ok"}
    `);
});
```

The address is `host:port`, `[v6]:port`, or a bare host that keeps the URL's port. The last `.connect()` wins.

To ask a public edge for a host it should refuse, set the header instead: `api.headers({ Host: 'grafana.internal.example' }).get('https://site.example/')`, compared with `HTTP/1.1 403 Forbidden`. The TLS name stays the URL's.

## Unreachable is a result

A request that never answers does not throw. Its response is one line, `unreachable: <reason>`:

| Reason       | When                                                                                |
| ------------ | ----------------------------------------------------------------------------------- |
| `refused`    | Nothing listens on the port, or a firewall rejects it                               |
| `timeout`    | No whole response in time: dropped packets, or a server that never answers          |
| `dns`        | No resolver knows the name                                                          |
| `reset`      | The connection was cut before the end                                               |
| `no route`   | The network has no way to the address                                               |
| `tls <CODE>` | The handshake failed or the certificate was refused, such as `tls CERT_HAS_EXPIRED` |

So proving that a port is closed takes one sentence, and no `try` that passes when anything throws:

```typescript
test('the NodePort is closed to the internet', async () => {
    // Given - the public address, on the port the cluster must not expose
    const result = await api.connect('203.0.113.10:30080').get('http://site.example/');

    // Then - the firewall drops it
    expect(result.response).toMatch('unreachable: timeout');
});
```

Other codes you may meet are `DEPTH_ZERO_SELF_SIGNED_CERT`, `ERR_TLS_CERT_ALTNAME_INVALID` and `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. They come from the TLS library Node runs on, so write `unreachable: tls {{string}}` when the test runs on several systems.

An answer where none was expected, or the reverse, fails and names both.

## `result.tls`: the certificate

Over https, `result.tls` holds what the server presented, trusted or not:

| Fact                   | What it says                                                            |
| ---------------------- | ----------------------------------------------------------------------- |
| `subject`              | The subject's common name                                               |
| `altNames`             | The names it is valid for, without their `DNS:` or `IP Address:` prefix |
| `issuer`               | The issuer's common name, or its organisation                           |
| `validFrom`, `validTo` | Two `Date` values                                                       |
| `daysRemaining`        | Whole days left at the time of the request, negative once expired       |
| `covers(host)`         | Whether it is valid for that host; a wildcard covers one label          |
| `authorized`           | Whether it is trusted and covers the URL's host                         |
| `authorizationError`   | Why it was refused, or `undefined`                                      |
| `protocol`             | The TLS version, such as `TLSv1.3`                                      |

A refused certificate keeps its facts, so an expired one says by how many days.

## Record the expected answer

`TEST_UPDATE=1` works here too, with two differences that keep the golden about the probe. An empty golden records the status, the `recordedHeaders` and the body. A golden that states no body keeps stating none, so a long HTML page never lands in a check of its status. A request that never answered is written as its one line.

## Every host of a platform

A suite can read its hosts when its specification file loads, then test each one:

```typescript
// specs/api/routes/answers.spec.ts
import { describe, expect, test } from 'vitest';

import { api, publicHosts } from '../deployed.specification.js';

describe('answers', () => {
    test.each(publicHosts)('%s answers over a certificate that covers it', async (host) => {
        // Given - the host, as the platform routes it
        const result = await api.get(`https://${host}/`);

        // Then - an answer, and a certificate naming the host with a month to spare
        expect(result.response).toMatch('HTTP/1.1 {{int}}');
        expect(result.tls?.covers(host)).toBe(true);
        expect(result.tls?.daysRemaining).toBeGreaterThanOrEqual(30);
    });
});
```

`publicHosts` is what the specification file read, from a cluster or a DNS zone. A host added to the platform is then tested with no change here. Under `test.each` one expected value serves every row, so it holds tokens where rows differ.

An application does the same with its own address: put the URL in the environment and run `npx vitest --run --project api` after the deploy step.

## Pitfalls

- **A `timeout` longer than the test's.** It bounds one request; vitest's 30 seconds bound the whole test. A suite of closed ports waits the full `timeout` for each.
- **An endpoint that streams forever** reads `unreachable: timeout`. Test it with a request the server ends.

## Next

- [API specs](api-specs.md): the same API in the test process, with its database.
- [Assertions](../reference/assertions.md#resultresponse-http-response-api): how a response is compared.
- [ADR-022](https://github.com/jterrazz/package-test/blob/main/docs/decisions/022-a-deployed-api-is-an-api-spec-with-a-url.md): why a deployed API is an option and not another kind.
