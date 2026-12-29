# Mobile specs (`specification.mobile`)

Open your native app on an iOS simulator, use it like a person, and compare the screen it ends on. The framework finds and boots the simulator, and starts the server that drives it.

```typescript
test('bookmarks an event from its detail screen', async () => {
    // Given - a visitor on the events feed
    const result = await mobile.open('news://events', async (visitor) => {
        // When - they open the concert and bookmark it
        await visitor.tap(button('Jazz night at the harbour'));
        await visitor.see(content('12 rapports publiés'));
        await visitor.tap(button('Bookmark'));
    });

    // Then - the capture reflects the screen after the interaction
    expect(result.content.text).toContain('Bookmarked');
});
```

## What it specifies

One question: given this backend and this visitor, what does the app show, and how does the screen read to someone who cannot see it?

The subject is the installed app, opened by a deep link and driven through the accessibility tree iOS publishes. A page in a browser is a [website spec](website-specs.md). A React Native component rendered off a device stays with jest for now.

```text
 your test ──▶ appium ──▶ simulator
     ▲                       │
     │                    your app
     │                       │
     └── the final screen ◀──┘
```

## Requirements: what the machine must have

1. **Xcode, opened once, and an iOS simulator.** `xcodebuild -checkFirstLaunchStatus` must exit with 0; if not, run `sudo xcodebuild -runFirstLaunch`. `xcrun simctl list devices` must show the device you name.
2. **Your app, installed on that simulator.** The framework opens it and never builds it. Install it with your own tooling, for example `xcrun simctl install <udid> <path>.app`.
3. **The driver, in your project.** Use Appium 3.x or 4.1 and later in the 4.x series. Choose an XCUITest driver that supports that major.

```bash
npm install -D appium webdriverio && npx appium driver install xcuitest
```

When one is missing, the error gives you that command.

## The constructor

```typescript
// specs/mobile/mobile.specification.ts
import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

export const { cleanup, mobile } = await specification.mobile({
    app: { bundleId: 'com.example.news' },
    device: { name: 'iPhone 17', os: '26.5' },
});

afterAll(cleanup);
```

### Options

| Option     | What it does                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| `app`      | `{ bundleId }`: the installed app                                                                    |
| `device`   | `{ name, os?, udid? }`: the simulator; leave it out when [the project owns it](#one-session-per-run) |
| `backend`  | `{ port? }`: a local server that [answers the app](#declared-backend)                                |
| `services` | What must run beside the app: a bundler, a database                                                  |
| `timeouts` | `{ action?, launch? }`: [how long to wait](#declared-timeouts)                                       |
| `appium`   | `{ url }`: a server [someone else runs](#a-declared-appium-server)                                   |
| `root`     | Where `appium` is installed, when the search is not enough (rule `no-redundant-root`)                |

`name` must match exactly. When it exists on several iOS versions, add `os: '26.5'`, or pin the `udid`. With no match or several, the error lists every device, so you never open Xcode to find out.

The constructor hands back `{ mobile, cleanup, udid }`, and `backendUrl` with a `backend`.

**A development build needs its bundler.** Metro is a process like any other, started before the app and stopped with the suite:

```typescript
import { specification } from '@jterrazz/test';
import { process } from '@jterrazz/test/services';

export const { cleanup, mobile, udid } = await specification.mobile({
    app: { bundleId: 'com.example.app' },
    device: { name: 'iPhone 17' },
    services: {
        metro: process({ command: 'expo start', ready: /Metro waiting on .*:(\d+)/u }),
    },
});
```

### Declared timeouts

Every verb waits by itself, so a test never sleeps. Two waits can be moved:

| Field    | What it covers                                             | Default   |
| -------- | ---------------------------------------------------------- | --------- |
| `action` | One element becoming visible, for `see`, `tap` and `fill`  | `30_000`  |
| `launch` | The driver building and starting, on a run's first session | `240_000` |

The defaults suit a release build. A development build also waits for Metro, whose cold start was measured at 31 to 32 seconds, just over the limit. State it once:

```typescript
// specs/mobile/mobile.specification.ts
export const { cleanup, mobile } = await specification.mobile({
    app: { bundleId: 'com.example.news' },
    device: { name: 'iPhone 17', os: '26.5' },
    // Dev-mode Metro cold boot measured at 31-32s, over the 30s default.
    // 45s covers the cold path with margin without hiding a real hang.
    timeouts: { action: 45_000 },
});

afterAll(cleanup);
```

Raise it to the slowest honest case and no further. The limit is what turns a hang into an error that names the element.

### A declared Appium server

`appium: { url: 'http://device-lab.example:4723' }` uses a server someone else runs, such as a device farm. The framework asks it for the device instead of booting one, and `cleanup` stops nothing it did not start.

### One session per run

Opening a driver session is slow, so a run opens one and every file shares it. Give the project the simulator, and each specification leaves `device` out:

```typescript
// a project of studio.config.ts: one simulator, one Appium server, one session for the run
const mobile = {
    device: { name: 'iPhone 17', os: '26.5' },
    reason: 'the app and its Appium install live in the workspace member',
    root: 'apps/mobile',
};
```

Files run one at a time, since two of them would fight over one app. [Mobile runs](../reference/mobile-runs.md) explains when a session is kept, replaced or ended.

## The chain

### One terminal action: `.open(deepLink?, scenario?)`

`.open()` closes and reopens the app, follows the deep link, plays the scenario, then captures the screen. State never survives from one test to the next. Without a link, the app opens on its first screen. A story across several screens is one scenario.

### Open scenarios: the When

A scenario holds gestures only. Assertions come after, on the result (rule `no-expect-in-scenario`).

| Verb                   | What it does                  |
| ---------------------- | ----------------------------- |
| `tap(element)`         | The device's word for a click |
| `fill(element, value)` | Fills a text field            |
| `see(element)`         | Waits until it is visible     |

| Target          | Finds                                                                                  |
| --------------- | -------------------------------------------------------------------------------------- |
| `button(name)`  | A button, by its label                                                                 |
| `field(label)`  | A text field, by its name or its value                                                 |
| `content(text)` | Any element whose label or value is that text, whole; `{ exact: false }` to contain it |
| `testId(id)`    | An element by its accessibility identifier, when nothing else names it                 |

An element off the screen is scrolled into view once. In a very heavy screen, such as a full-page web view, it may stay out of reach: prefer a deep link.

`tap` and `fill` refuse a target that matches several elements, and list them. `see` accepts any match, because iOS often shows the same label on a container and its child. To choose one, search inside a container:

```typescript
await visitor.tap(within(testId('event-list'), button('Bookmark')));
```

There is no `gone()` on a device, no link or heading, and no landmark such as `main()`. Using one is an error that says so ([The visitor](../reference/visitor.md)).

## The result

| Member           | What it gives you                                             |
| ---------------- | ------------------------------------------------------------- |
| `result.screen`  | The whole screen as a tree, even below the fold: compare this |
| `result.content` | The visible texts, one per line, to check a single thing      |

### The `screen` golden: one per screen

iOS describes a screen with many empty layers. `result.screen` removes them, so the file stays readable:

```json
{
    "type": "Application",
    "label": "News",
    "children": [
        { "type": "StaticText", "label": "Signals" },
        { "type": "Button", "label": "Jazz night at the harbour" },
        { "type": "TextField", "label": "Email", "value": "a@b.test", "identifier": "email-field" }
    ]
}
```

```typescript
test('shows the events feed behind its deep link', async () => {
    // Given - the events screen
    const result = await mobile.open('news://events');

    // Then - one golden covers the whole screen
    expect(result.screen).toMatch(file('./__expected__/events.screen.json'));
});
```

`TEST_UPDATE=1` writes the file. Dates and counters go through [tokens](../reference/tokens.md). What is removed exactly is in [Mobile runs](../reference/mobile-runs.md#how-a-screen-is-simplified).

## Declared backend

Give the app a server whose replies you choose. The option starts it, and each test declares what it answers with [stubs](../reference/stubs.md):

```typescript
// specs/mobile/mobile.specification.ts
export const { backendUrl, cleanup, mobile } = await specification.mobile({
    app: { bundleId: 'com.example.news' },
    backend: { port: 4820 },
    device: { name: 'iPhone 17', os: '26.5' },
});

afterAll(cleanup);
```

```typescript
// specs/mobile/events/feed.spec.ts
import newsroom from './__setup__/stubs/newsroom.stubs.js';

describe('feed', () => {
    test('renders the events feed from the declared backend', async () => {
        // Given - the backend under stub for this chain
        const result = await mobile.intercept(newsroom).open('news://events');

        // Then - the screen rendered what the stub declared
        expect(result.screen).toMatch(file('./__expected__/events.screen.json'));
    });
});
```

**You hand the address to your bundler**, for example `EXPO_PUBLIC_API_URL=<backendUrl> npx expo start`. The bundler is yours, so the framework never touches it. Metro writes that value into the bundle, so a fixed `port` lets a warm Metro survive from one run to the next. Without `port`, a free one is taken.

Stubs reset at each chain. A request none of them matches is answered 501, and `.open()` then fails with the list of those requests ([the exact behaviour](../reference/website-runs.md#the-stub-backend)).

## When a test fails

The error names the element, lists the labels on screen, and gives the path of a screenshot under `.artifacts/vitest/evidence/`. It stays there until the next run starts.

The simulator runs without a window. To watch one run, set `TEST_MOBILE_HEADED=1` for it.

## Where the files go

```text
specs/mobile/
├── mobile.specification.ts
└── <domain>/
    ├── <aspect>.spec.ts
    ├── __expected__/
    └── __setup__/stubs/
```

A mobile chain has no `.seed()` and no request file, so there is no `__seeds__/` nor `__requests__/`.

## Pitfalls

- **Retrying a slow first run.** The first session builds the driver, about 40 seconds, once per simulator. Later ones take seconds.
- **Ordering files by name.** vitest follows no name order, so a `z-` prefix does nothing. A test that proves something across a restart opens the app twice.
- **Looking below the fold in `result.content`.** It holds only what is visible. The rest is in `result.screen`.
- **Calling `.intercept()` without `backend`.** It fails at once and names the option to add.
- **Sleeping around a slow start.** Declare `timeouts` instead.

## Next

- [The visitor](../reference/visitor.md): how an element is named, and why a name must be whole.
- [Stubs](../reference/stubs.md): describe what the backend replies.
- [Mobile runs](../reference/mobile-runs.md): sessions, the simulator, and what a run leaves behind.
