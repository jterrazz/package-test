# Component specs (`component`)

Render one component in a real browser, act on it like a person, and compare what it drew. It works for a React component, a React hook, or a plain function that writes to the DOM.

```tsx
import { button, component, content, file } from '@jterrazz/test';
import { defineStub, http } from '@jterrazz/test/stubs';
import { describe, expect, test } from 'vitest';

import { PostTable } from '../post-table.js';

const listing = defineStub({
    request: http.get('/api/posts'),
    response: http.json({ posts: [{ id: 1, title: 'A first post' }], total: 200 }),
});

describe('PostTable', () => {
    test('says how much of the collection the table is showing', async () => {
        // Given - a page of one row answering for a collection of two hundred
        const result = await component.intercept(listing).render(<PostTable />, async (visitor) => {
            await visitor.see(content('Showing 1 of 200 posts'));
        });

        // Then - the table is qualified by what it is not showing
        await expect(result.tree).toMatch(file('./__expected__/one-of-two-hundred.aria.yaml'));
        expect(result.console.text).toBe('');
    });
});
```

## What it specifies

One question: given this network and this parent, what does the component put on the screen, and what does it report back?

A test reads what a user or a parent can see: the outline a screen reader walks, the text, the markup, the console. It does what they can do: click, fill, press, change the props, take the component away.

The browser is a real headless Chromium, through Vitest Browser Mode. A simulated DOM behaves almost like a browser, and what ships runs in a real one ([ADR-003](https://github.com/jterrazz/package-test/blob/main/docs/decisions/003-a-rendered-component-is-a-specification-on-vitest-browser-mode.md)).

The test sits with its subject, in `__tests__/`. The `.tsx` suffix is what sends it to the browser:

```text
src/presentation/posts/
├── post-table.tsx
├── use-modal-dialog.ts
└── __tests__/
    ├── post-table.test.tsx
    └── use-modal-dialog.test.tsx
```

The rule `no-dom-in-module-test` refuses a rendered test named `.test.ts`, and says to rename it.

## What it does not do

| You have                               | Because                                             | Write instead                           |
| -------------------------------------- | --------------------------------------------------- | --------------------------------------- |
| A React Native screen                  | A native view never reaches Chromium                | Keep jest for now                       |
| An `.astro` page                       | A page is the assembled product, met at an address  | A [website spec](website-specs.md)      |
| A React island inside an `.astro` page | The island is a rendered unit                       | A component test beside the island      |
| A Next.js server component             | It renders on the server; there is nothing to mount | A website spec, through the served page |

**Node stays in Node.** A page has no filesystem, no process and no socket. A name that needs one, such as `specification.api()` or `postgres()`, throws where you call it and says so.

## The constructor: there is none

The other kinds start something, and keep it in a `*.specification.ts` file. A component starts nothing, so you import `component` and call it. What a specification file would hold is split in two:

| What                                                                               | Where it goes                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| The app's providers, its Vite pipeline, the page size, the timezone and the locale | The `component` project, in `studio.config.ts` |
| The stubs, a wrapper, the time, a page size for one test                           | The chain                                      |

```typescript
// apps/web/studio.config.ts: its test section
const projects = {
    component: {
        reason: 'the app renders through its Vite pipeline, inside its providers',
        vite: './web/vite.config.ts',
        wrap: './web/src/providers.tsx',
    },
};
```

`wrap` is the path of a module whose default export is `(ui) => ReactNode`. It goes around every render, so put your providers there, and not your router: which routes exist changes from test to test.

`vite` is your app's own config, so that styles, aliases and plugins work. Only its pipeline is used, never where the app lives. [The component project](../reference/component-project.md) lists every option, and shows the setup for an Astro app.

## The chain

Each setup returns a new chain, so nothing leaks from one test to the next:

| Setup             | What it does                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `.intercept(...)` | Says what the network replies, with the same [stubs](../reference/stubs.md) as everywhere      |
| `.wrap(fn)`       | Wraps this render: a router, a `<StrictMode>`, one more provider                               |
| `.clock(iso)`     | Pins the page's `Date`, and leaves timers alone, since React needs them                        |
| `.viewport(size)` | Sets the page size for this test, for a component that reads `matchMedia` or a container query |

| Action                        | What it mounts                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| `.render(<X />, scenario?)`   | A React tree                                                                       |
| `.render((container) => ...)` | A DOM function, handed an empty container; it may return a function that cleans up |

The scenario receives the visitor and holds only gestures: assertions come after, on the result (rule `no-expect-in-scenario`). Its verbs are `click`, `fill`, `check`, `select`, `hover`, `drag`, `press`, `see` and `gone` ([The visitor](../reference/visitor.md)). A component adds two, for what a parent does:

| Verb           | What it does                                  |
| -------------- | --------------------------------------------- |
| `rerender(ui)` | Hands new props to the same mounted component |
| `unmount()`    | Takes the component off the screen            |

**Every request needs a stub.** A component that fetches something you did not declare fails the render, and the error names the request. That holds with no stub at all, which is how you say that a component has no network. When the scenario fails too, the error still names the request, because it is the cause: the button never appeared since its data never came.

## The result

| Member                  | What it gives you                                                             |
| ----------------------- | ----------------------------------------------------------------------------- |
| `result.tree`           | The outline a screen reader walks: the first thing to compare                 |
| `result.content`        | The text a reader sees                                                        |
| `result.visibleContent` | The same, without elements drawn at `opacity: 0`, for a frame of an animation |
| `result.html`           | The markup, for a class or an attribute the outline cannot show               |
| `result.console`        | Every console message, and every uncaught exception, one line each            |
| `result.errors`         | Only the errors                                                               |

```typescript
await expect(result.tree).toMatch(file('./__expected__/two-of-two-hundred.aria.yaml'));
expect(result.html.text).toContain('row row--live');
expect(result.errors.text).toBe('');
```

**Await `toMatch(file(...))` here.** The result is captured in the page and the file is read by Node, so the comparison crosses from one to the other. Without `await`, a failure appears as an unhandled error attached to no test, and the test itself is reported as passed. The run still exits with an error. Look for `Unhandled Errors` in its output.

`TEST_UPDATE=1` writes the files, as everywhere.

### The view golden: the outline with its geometry and its paint

The outline does not say where things are or how they are painted. A richer text format does, for projects whose own rendering kit records it. This package defines the format and does not record it yet: [Rendered views](../reference/rendered-views.md).

### Pixel goldens: a curated, exact set

A picture is the last resort. It earns its place by proving one paint recipe that no text can state, such as a blur or a gradient, and that no other picture already proves. A state of the product never earns one. The weight of the pictures is limited by the rule [`pixel-golden-within-budget`](../reference/linting.md#pixel-golden-within-budget) ([the full terms](../reference/rendered-views.md#pixel-goldens)).

## Test a hook

A hook has nothing to show, so give it a small component written in the test. It carries what the test needs, here a button that opens a dialog:

```tsx
import { button, component, dialog, focused } from '@jterrazz/test';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

// The Given of a hook spec is a Host, written HERE: the component carrying the
// States the test needs is part of the test, not of the app.
function Host({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(false);

    const show = (): void => {
        setOpen(true);
    };

    const dismiss = (): void => {
        setOpen(false);
        onClose();
    };

    if (!open) {
        return (
            <button onClick={show} type="button">
                Open
            </button>
        );
    }

    return (
        <dialog aria-label="Host" open>
            <button onClick={dismiss} type="button">
                Close
            </button>
        </dialog>
    );
}

describe('focus', () => {
    test('gives the keyboard back to whatever opened it', async () => {
        // Given - a dialog opened from a button and then dismissed
        const onClose = vi.fn<() => void>();

        await component.render(<Host onClose={onClose} />, async (visitor) => {
            await visitor.click(button('Open'));
            await visitor.see(dialog('Host'));
            await visitor.click(button('Close'));
            await visitor.gone(dialog('Host'));
            await visitor.see(focused(button('Open')));
        });

        // Then - the owner heard the dismissal exactly once
        expect(onClose).toHaveBeenCalledOnce();
    });
});
```

`rerender` can then swap the handler, and `unmount` is the parent walking away.

## Test a function that writes to the DOM

```tsx
const result = await component.render((container) => {
    renderSessionRows(container, rows);
});
```

It mounts in the same browser, under the same visitor, and loads no React. Keep the braces around the body: without them the arrow function returns the call's result, and the linter refuses it.

## Give it a router

A screen that renders `<Link>` or reads `useParams()` throws without a router. Pass `createRoutesStub([...])` to `.wrap()`: the routes are the Given of that test. The route module itself is a website spec, and a loader is a module test.

## Pitfalls

- **Using `@testing-library/react`, `happy-dom` or jsdom.** The rule `no-second-test-runtime` refuses them: a second runtime gives a second answer.
- **Writing `browser:` in a config by hand.** `component()` sets the browser, its version, the service worker and the dependencies to prepare. Without that last one, the first run reloads the page under your test.
- **Checking the focus with a golden.** The outline does not carry it. Use `see(focused(...))` ([Modifiers](../reference/visitor.md#modifiers)).
- **Opening `intercept()` around a `.render()`.** The render installs its own stubs last and answers everything. Declare them on the chain. In a `.test.tsx`, keep `intercept()` for code the test calls itself.
- **Taking the first suggestion when a name is ambiguous.** The error lists what each fix leaves. Read it: the region it offers may not be the one you meant.

## Next

- [The visitor](../reference/visitor.md): every verb, and how an element is named.
- [Stubs](../reference/stubs.md): describe what the network replies.
- [The component project](../reference/component-project.md): options, and how your Vite config is used.
