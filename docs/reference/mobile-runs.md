# Mobile runs

What happens around a mobile test: how the simulator is found, how long a driver session lives, and what a run leaves on the machine. [Mobile specs](../guides/mobile-specs.md) is the guide.

## The simulator

It is resolved through `xcrun simctl`. `name` matches exactly. `os` narrows it, as `'26.5'` or `'iOS 26.5'`. A `udid` skips the search. No match and several matches are both refused, with the full list of devices.

A simulator that is off is booted (`simctl boot`, then `bootstatus`). One already on is used as it is, and stays on after the run. `xcrun simctl shutdown <udid>` turns it off.

**No window opens.** Each session asks the driver for it (`appium:isHeadless: true`), and a window already showing that simulator is closed. `TEST_MOBILE_HEADED=1` shows it for one run. It is an environment variable and not an option, so no committed file can make every run open a window.

## The Appium server

Without a declared `appium`, and unless the run already has one, the server is started from your project's `node_modules/.bin/appium`, on a free port, and asked for `/status` until it is ready. It ends [as every declared process does](services.md#process-the-one-shape-an-external-process-takes).

**WebDriverAgent ends with the server that started it.** The driver keeps its `xcodebuild` alive past the session and past the server's own exit. So the teardown also ends that `xcodebuild`, the one naming this simulator, and the runner app inside it. The watchdog of a run that was killed does the same. A server you declared is yours, and so is its WebDriverAgent.

Each new server starts WebDriverAgent again, with its build already cached. A project that declares its device pays that once per run. A file that starts its own server pays it once per file.

**A declared server** receives the device as capabilities: `appium:deviceName`, `appium:platformVersion` from `os`, and `appium:udid` when you name one. The machine it runs on owns its simulators.

```typescript
export const { cleanup, mobile } = await specification.mobile({
    app: { bundleId: 'com.example.news' },
    appium: { url: 'http://device-lab.example:4723' },
    device: { name: 'iPhone 17', os: '26.5' },
});
```

## The driver session

Under a server that outlives the file, a `mobile()` project opens one session per worker for the whole run. Such a server is a declared one, or the run's own.

1. The project's setup gives every file an empty ledger under `.artifacts/vitest/mobile-sessions/`.
2. The first `.open()` creates the session and writes it there.
3. Each later file of that worker, asking the same server for the same capabilities, joins it.
4. The setup ends it once the last file has run. `cleanup` leaves it alone.

The server is asked to hold the session through five idle minutes (`appium:newCommandTimeout: 300`). Before joining, a file checks that it is alive (`GET /session/:id/timeouts`). A session that is gone is replaced. One that cannot be confirmed, after a timeout or a 5xx, is deleted first and then replaced, so it never keeps the device.

A specification that names another app, or another device on a declared server, gets its own session.

**The project owns the device.** `mobile({ device, root })` names the simulator and where `appium` is installed, with `root` read from the config's own root. A specification then leaves `device` out. One that names another simulator, version or UDID is refused, since only the project's device was booted.

**Files run one at a time** by default. A server that gives every session its own app, such as a test double of Appium, allows `serial: false`.

**If your own setup serves the declared server**, list it before the one of `mobile()`. Setups end in reverse order, so the session closes while its server still answers.

Two cases keep one session per specification instead, ended by `cleanup`:

- a vitest project written by your own tool, without `mobile()`, since nothing provides the ledger;
- a server the specification starts itself, under a project that declares no device, since the session cannot outlive it.

## How a screen is simplified

The raw tree is deep, because React Native wraps each view in unlabelled `XCUIElementTypeOther` nodes. In `result.screen`:

- a node with no label, value or identifier is dropped, and its children move up;
- an element repeated as its own child appears once;
- type names lose their `XCUIElementType` prefix;
- a value or an identifier that repeats the label is left out.

It covers the whole mounted screen, rows below the fold included. `result.content` covers only what is visible.

## How an element is found

A verb looks every 500 ms until at least one visible element matches. When only one off the screen does, it is scrolled into view once, by its id, and the search goes on. `content(text)` compares with `==`, and with `CONTAINS` under `{ exact: false }`. `button(name)` reads `XCUIElementTypeButton`, and `field(label)` reads text fields and secure ones.
