# The visitor

Everything a test can do on a screen, and how it names an element. The words are the same for a [website](../guides/website-specs.md), a [component](../guides/component-specs.md) and a [mobile app](../guides/mobile-specs.md).

```typescript
await visitor.fill(field('Email'), 'visitor@site.test');
await visitor.click(button('Subscribe'));
await visitor.see(content('Thanks for subscribing'));
```

A **verb** acts, such as `click`. A **target** names an element as a person would, by what it is and what it is called, such as `button('Subscribe')`. There is no CSS selector and no XPath: a user sees neither.

## Verbs

Every verb waits for its element, so you never sleep. A scenario only acts, and holds no `expect()` (rule `no-expect-in-scenario`).

| Verb                     | What it does                          | Where              |
| ------------------------ | ------------------------------------- | ------------------ |
| `see(target)`            | Waits until it is visible             | Everywhere         |
| `fill(target, value)`    | Fills a field                         | Everywhere         |
| `click(target)`          | Clicks                                | Website, component |
| `tap(target)`            | Taps                                  | Mobile             |
| `gone(target)`           | Waits until it is hidden or removed   | Website, component |
| `press(key)`             | Presses a key, such as `'Enter'`      | Website, component |
| `select(target, option)` | Chooses an option in a select         | Website, component |
| `check(target)`          | Checks a box or a radio button        | Website, component |
| `hover(target)`          | Moves the pointer over it             | Website, component |
| `drag(target, from, to)` | Presses, moves and releases           | Website, component |
| `goto(path)`             | Opens another page of the site        | Website            |
| `rerender(ui)`           | Gives new props to the same component | Component          |
| `unmount()`              | Takes the component away              | Component          |

A verb or a target used where it does not exist is an error that says so. [The capability matrix](https://github.com/jterrazz/package-test/blob/main/docs/guides/test.md#the-capability-matrix) is generated from the code and shows every pair. `gone()` is missing on mobile because the iOS tree cannot yet prove that something is absent.

### `see()` and `gone()` are the synchronization

`see()` is how a scenario waits, through a network call, an animation or a slow start. `gone()` is the same, the other way round, and is how you test that a dialog closed.

Both take a [modifier](#modifiers): `see(focused(button('Open')))` waits for the keyboard to arrive there.

On mobile, `see()` accepts several matches, because iOS often shows one label on a container and on its child. Everywhere else it wants exactly one, like any verb.

### `drag()` presses on the target and moves in steps

`from` and `to` are fractions of the element's box: `{ x: 0, y: 0 }` is its top left corner, and `{ x: 1, y: 1 }` its bottom right:

```typescript
// testId: the week is one image, and the vocabulary names no image
const week = testId('week');
await visitor.drag(week, { x: 0.15, y: 0.5 }, { x: 0.65, y: 0.5 });
```

It uses the browser's real mouse, in steps of 4 pixels at most. The page receives `pointerdown`, a `pointermove` on each element crossed, then `pointerup`. `from` must be inside the box. `to` may be outside.

When the element never shows, the error names it. In a component, that comes one second before the test's own limit, so you see the useful message.

## Targets

On every kind:

| Target          | Finds                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `button(name)`  | A button, by its name                                                                                   |
| `field(label)`  | An input, by its name or its label                                                                      |
| `content(text)` | Any element whose text is this one, whole                                                               |
| `testId(id)`    | `data-testid`, or the accessibility identifier on mobile: [a last resort](#testid-the-one-escape-hatch) |

On a website and a component:

| Target            | Finds                                                                |
| ----------------- | -------------------------------------------------------------------- |
| `link(name)`      | A link                                                               |
| `heading(name)`   | A heading                                                            |
| `dialog(name?)`   | A `<dialog>` or `role="dialog"`; a closed one is absent              |
| `status(name?)`   | A region that announces a result                                     |
| `table(name?)`    | A table, by its caption or its name                                  |
| `row(name?)`      | A row, by the text of its cells                                      |
| `listitem(name?)` | An item of a list                                                    |
| `option(name)`    | An option of a select. Look for it inside its field, with `within()` |

`see(option('LinkedIn'))` asks whether the option is offered, not whether it shows: a closed select draws none of its options.

### Landmarks

The large regions of a page, to search inside. The name is optional:

| Landmark               | Finds                            |
| ---------------------- | -------------------------------- |
| `banner(name?)`        | The page's header                |
| `navigation(name?)`    | A `<nav>`                        |
| `main(name?)`          | The main content                 |
| `complementary(name?)` | An `<aside>`                     |
| `contentinfo(name?)`   | The page's footer                |
| `region(name?)`        | A `<section>` that has a name    |
| `form(name?)`          | A form that has a name           |
| `search(name?)`        | A `<search>`, or `role="search"` |

They are the ARIA landmarks, and no more. A `<section>` or a `<form>` with no name is not one. An iOS screen has none, so using one there is an error.

### Modifiers

Ask about the state of an element, with `see` or `gone`:

| Modifier                   | Asks                                                     |
| -------------------------- | -------------------------------------------------------- |
| `focused(element)`         | Is the keyboard there?                                   |
| `disabled(element)`        | Does it refuse input? `enabled(element)` is the opposite |
| `selected(element)`        | Is it the chosen option?                                 |
| `valued(element, 'value')` | Does the field hold this, right now?                     |

```typescript
await visitor.press('Escape');
await visitor.gone(dialog('Settings'));
await visitor.see(focused(button('Open')));
await visitor.see(disabled(button('Publish')));
await visitor.see(selected(option('LinkedIn')));
await visitor.see(valued(field('Title'), 'Launch teaser'));
```

**The focus is only here.** The outline (`result.tree`) does not carry it. It does carry `[disabled]` and `[selected]`, so compare the outline for a whole screen, and use a modifier for one control.

When a page has several selects, look inside the right one, and name the result. The linter refuses three calls inside a verb (`unicorn/max-nested-calls`):

```typescript
const channel = within(field('Channel'), selected(option('LinkedIn')));
await visitor.see(channel);
```

### `within(scope, target)`

Search inside something, as in "the Articles link in the menu":

```typescript
await visitor.click(within(navigation(), link('Articles')));
```

Scopes nest, and any target can be one. On mobile, that is usually a `testId`:

```typescript
await visitor.click(within(main(), within(region('Series'), link('Part 2'))));
await visitor.tap(within(testId('event-list'), button('Bookmark')));
```

Each level must match exactly one element. When a scope is the ambiguous one, the error names the scope.

### `testId()`: the one escape hatch

The only target that names something a user cannot see. Say in a comment what the element lacks (rule `test-id-states-what-is-missing`):

```typescript
// testId: the row has no accessible name; the cells carry the data
await visitor.click(within(testId('row-3'), button('Delete')));
```

Write it on the same line or the one above. The day the element gets a name, the comment is false, and you change the target.

## Matching

### Designating exactly one element

**A target that matches several elements is refused** (rule `target-matches-one-element`). Taking the first one would keep the test green while it acts on something else. The error lists the candidates and what each fix leaves:

```text
found: Ambiguous element: link("Articles") matched 2 elements on http://site.test/ambiguous:
  1. <a href="/articles">Articles</a>  in <nav>
  2. <a href="/articles">Articles</a>  in <footer>
why: A verb acts on exactly ONE element: a target that matches several is refused, never settled by the first.
fix: designate one of them:
  • scope it       within(navigation(), link("Articles"))   [leaves 1 of 2]   [also here: contentinfo()]
  • other element  a heading(), button() or field() may name one thing where this does not
read: docs/reference/linting.md#target-matches-one-element
```

The count covers every matching element. The report lists the first ten in order and shortens each text to 80 characters after collapsing whitespace. When the list is cut short, the suggestions describe only the examples shown.

It offers only what helps: a landmark that holds every candidate is left out, and so is a `<section>` with no name. When an element matched by a name that is not its text, such as an `aria-label`, that name is shown.

On mobile there are no landmarks, so the error shows the identifiers it found:

```text
found: Ambiguous element: button("Bookmark") matched 3 elements on the screen:
  1. Button "Bookmark"  [testId: event-1-bookmark]
  2. Button "Bookmark"  [testId: event-2-bookmark]
  3. Button "Bookmark all"
why: A verb acts on exactly ONE element: a target that matches several is refused, never settled by the first.
fix: designate one of them:
  • scope it       within(testId('...'), button("Bookmark")): a screen has no landmarks, and any target works as the scope
  • test id        testId("event-1-bookmark")   [also here: event-2-bookmark]
  • other element  a button() or field() may name one thing where this does not
read: docs/reference/linting.md#target-matches-one-element
```

### A name designates the accessible name WHOLE

`link('Articles')` does not match "Read Articles". Otherwise, a test could act for years on the wrong element:

```typescript
await visitor.click(link('Articles')); // exactly "Articles"
await visitor.click(link('Articles', { exact: false })); // also "Read Articles"
```

Every named target takes `{ exact: false }`. Use it when part of the name changes, such as a count. When the same name appears twice, use `within()` instead.

**The name is the one a screen reader says**, and `result.tree` prints it. It can differ from the text: a button with two parts may read `Experiments9` as text and be named "Experiments 9", and a field is named by its label. On a device, it is the element's label.

## Pitfalls

- **Widening an ambiguous name with `{ exact: false }`.** It matches more, and you want less. Use `within()`.
- **Starting with `testId()`.** A heading, a button or a field usually has a name already.
- **Writing the beginning of a name.** It finds nothing. Copy the whole name from `result.tree`.
