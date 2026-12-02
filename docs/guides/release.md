# Release

Publish a new version of `@jterrazz/test` on npm. Merging to `main` publishes nothing: a release is a decision the maintainer takes.

## The four steps

1. **Change the version, alone.** In `package.json`, in a commit whose subject is `chore: <version> — <what changed>`. There is no `CHANGELOG.md`: that subject and the release notes are the record. For a major version, also add what a project must change to [Upgrade](upgrade.md).
2. **Rehearse.** `make rehearse` runs the whole check on that commit, on Linux as CI will. It must exit with 0 ([what it does](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/commands.md#a-rehearsal-on-linux)). The shared CI has no Bun yet, so `specs/cli/node/bun.spec.ts` is skipped there and says so. Run it on a machine with Bun 1.4.5, and note the result in the release.
3. **Create the GitHub release**, with its tag on that commit. This is the only trigger: `.github/workflows/publish.yaml` waits for it.
4. **Watch the run.** It repeats the full check, then publishes only if it is green.

The run publishes with `npm publish --access public --provenance`, on Node 24. The provenance links the package on npm to the run that built it, so anyone can verify where it came from. The shared workflow is `publish-npm.yaml` of [studio-actions](https://github.com/jterrazz/studio-actions).

The check runs again inside the release, so a broken suite stops a publication and never a merge.

## What leaves the tree

Only what `files` names in `package.json`:

| In the package | Without                                                                      |
| -------------- | ---------------------------------------------------------------------------- |
| `dist/`        | The source maps, which only coverage reads                                   |
| `schema/`      |                                                                              |
| `docs/`        | `docs/guides/test.md` and `docs/decisions/`, which are about this repository |

**The manual ships because the code points at it.** A lint message ends with `read: docs/reference/linting.md#...`, and that page must be there in your `node_modules`. `specs/cli/node/pages.spec.ts` checks it on the packed file.

A shipped page may still link to one that stays home. Those are read in the repository, at <https://github.com/jterrazz/package-test/tree/main/docs>.

**The programs of this repository never ship.** They are built into `.artifacts/dev/`. A test reads the packed file and fails when it names one of this repository's own rules, or misses a module it needs.

**No command is installed either.** The checker is `dist/checker.js`, a private entry that the `test()` preset hands to `typescript check` ([how](https://github.com/jterrazz/package-typescript/blob/main/docs/reference/quality-checks.md#a-presets-checks)). Its findings carry the names `jterrazz-check/<name>`, which [the ratchet](../reference/linting.md#the-ratchet-the-test-section-of-studiobaselinejson) counts.

What a project can import is listed in [Architecture](../concepts/architecture.md#what-the-tree-publishes).

## What it leaves in a project

Nothing that lasts. A run writes under `.artifacts/`, and in one temporary folder that it removes ([every path](../reference/vitest-projects.md#where-a-run-writes)). Containers are the exception, which is why `afterAll(cleanup)` is a rule: a suite that forgets it leaves its containers to the next one.

## Pitfalls

- **Pushing the version and waiting.** Nothing is published until you create the GitHub release.
- **Releasing from a red tree.** The run refuses after the tag exists, so you must move the tag once it is fixed.
- **Expecting a new file to ship.** Add it to `files`.

## Next

- [Develop](develop.md): the checks to run before a release.
- [Upgrade](upgrade.md): what a project does with a new major version.
