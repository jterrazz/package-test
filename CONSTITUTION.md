# Constitution

What I, the maintainer, expect of @jterrazz/test. Only I change this page: an agent may question it, never edit it.
When the code disagrees with it, the code is wrong.

An article marked _To confirm_ was understood from the project, and waits for my word.

## Why it exists

A green test often proves very little. This package makes a test say what it needs, do one thing and compare the whole result.

## What I expect

1. **A result is compared whole.** Not one field out of ten.
2. **Exact, always.** We never loosen a comparison to go faster.
3. **Mostly end to end.** A test looks at what a user would see.
4. **A test reads like a sentence.** Someone who does not code can guess what it checks. _To confirm._

## What I refuse

5. **No test that proves nothing.** It costs time and gives false comfort.
6. **No bridge to the past.** A new major version drops the old way.
7. **No window opened while testing.** It runs without disturbing anyone.

## Where it goes

8. **Faster loops.** Speed comes from running what a change reaches.

## Where it stops

9. **It tests, it does not lint code.** Only the rules about tests live here.
