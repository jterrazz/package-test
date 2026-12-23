# How a test reads

Every test in this manual has the same shape, whatever it tests. Five ideas explain it, and this page gives them in the order you meet them.

```text
 Given   setups, then
         what surrounds it
           │
 When    one action ──▶ your code
           │
 Then    the whole result
         against what you wrote
```

## 1. The subject decides the kind

You test an HTTP API, a command, a web page, a module with a real database. That subject is the **kind** of the test, and [an ordered list of questions](../start/getting-started.md#which-kind-of-test) picks it.

Most kinds have a constructor, such as `specification.api()` or `specification.cli()`. You call it once per suite, in a `*.specification.ts` file. It starts what the suite needs and returns two things: a **runner** (`api`, `cli`, ...) that your tests call, and a `cleanup` you pass to `afterAll`. A module test and a component test need no such file. The code behind one kind is called a **specification**.

## 2. A test is one chain, with one action

```typescript
const result = await api.seed(file('./__seeds__/two-users.sql')).get('/users');
```

Read it as a sentence. The **setups** come first: `.seed()`, `.intercept()`, `.clock()`, `.env()`. Then comes exactly one **action**: `.get()`, `.exec()`, `.visit()`, `.trigger()`, `.call()`. The action runs, and hands back a result.

One action per chain keeps a failure readable: whatever went wrong happened in that action.

## 3. Prefer the real thing around the subject

A subject rarely runs alone. Take the first of these that fits:

1. The real thing, in the test process.
2. A service the framework starts: `postgres()`, `redis()`, `sqlite()`, `process()`.
3. A **stub**, a declared reply for a call that leaves your machine: `defineStub()`, `.intercept()`.
4. A typed double of an interface your code is handed: `mockOf()`.

The list is an order because each step down proves less. Time has its own tool, `clock`, which pins it to an instant you choose ([Time and doubles](../reference/time-and-doubles.md)).

## 4. A screen is driven the way a person uses it

```typescript
await visitor.click(button('Subscribe'));
await visitor.see(content('Thanks'));
```

A page, a component and a native app all hand your test a **visitor**. It finds elements by role and by the name a person would read, never by CSS selector. A test then survives a change of markup, and breaks when the button loses its name ([The visitor](../reference/visitor.md)).

## 5. The whole result is the expectation

A result exposes what the action produced: `result.response`, `result.stdout`, `result.table('users')`, `result.tree`. One matcher, `toMatch`, compares it whole.

You write the expected value in the test. When several tests share it, it moves to a file: `file('./__expected__/help.txt')`. A value that changes on each run is a **token**, such as `{{uuid}}` or `{{iso8601}}`. `TEST_UPDATE=1` writes the expected values, and you review the diff.

> On a plain string such as `result.stdout.text`, `toMatch` is vitest's own check for a part of the text. Only a framework result is compared whole ([Common mistakes](../reference/assertions.md#common-mistakes)).

## What a test stands on sits beside it

The files a test reads live in folders next to it, spelled with underscores on both sides. The underscores say that the folder is not something being tested.

| Folder          | Holds                          |
| --------------- | ------------------------------ |
| `__seeds__/`    | SQL that fills the database    |
| `__requests__/` | What is sent                   |
| `__fixtures__/` | Files the program reads        |
| `__expected__/` | What the result is compared to |
| `__setup__/`    | Helper code                    |

## Next

- [Which kind of test](../start/getting-started.md#which-kind-of-test): the table that sends you to the guide of your subject.
- [Conventions](conventions.md): where a test lives, how it is named, and why.
- [Assertions](../reference/assertions.md): every result and the matchers it accepts.
