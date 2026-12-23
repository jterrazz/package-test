# The component project

Every option of the `component` project, and exactly what it takes from your app's Vite config. [Component specs](../guides/component-specs.md) is the guide.

## The options

They go under `test.projects.component` in `studio.config.ts`, each project with its `reason`:

| Option                | Description                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `wrap`                | Module path, default-exporting `(ui) => ReactNode`: the app's own providers, around every render of the project           |
| `vite`                | The app's pipeline: a config path, the object, or the function a framework exports. Only the PIPELINE is adopted (below)  |
| `clock`               | An ISO instant pinned for every render, for a project whose components stamp the time                                     |
| `viewport`            | `{ width, height }` of the page. Default `1280 × 720`                                                                     |
| `timezone` / `locale` | The browser context's. Defaults `'UTC'` and `'en-US'`                                                                     |
| `root`                | The directory `vite` and `wrap` are resolved against. Default: the directory holding `studio.config.ts`                   |
| `include` / `exclude` | The globs. Derived: `specs/component/**/*.test.tsx`, and each root holding a `*.test.tsx`; state your own to replace them |
| `timeout`             | Raise (or lower) the preset's 30 s for this project alone                                                                 |
| `serial`              | `fileParallelism: false`: the project's renders run one file at a time                                                    |

**Paths.** A relative `vite` or `wrap` is read from the project's `root`, which is the folder of `studio.config.ts` unless you state one. A `root` you state is read from that same folder.

**`wrap` is a path, not a function**, because a page imports an address. The providers reach it through a setup file generated under `.artifacts/`. Nothing in your code imports the module, so `test()` declares it to knip as an entry and you declare nothing.

## What is taken from your Vite config

Only the pipeline. An app's config also says where the app lives (`root`, `build`, `server.port`, `publicDir`), and taking those would move the run away from its tests.

The keys that are kept: `plugins`, `resolve`, `esbuild` or `oxc`, `css`, `define`, `assetsInclude`, `envPrefix`, `json` and `optimizeDeps`. Your `plugins` and your `optimizeDeps.include` are added to the project's own, never put in their place.

List in `optimizeDeps.include` every dependency a component imports. One that Vite first meets during a test is prepared in the middle of the run, and the reload fails the tests already loading.

**The JSX transform follows the Vite you installed.** Vite 8 reads `oxc`, and versions 6 and 7 read `esbuild`. `component()` states its default on the right key and drops the other. A `jsxImportSource` or a classic runtime of your own wins over it.

**A path alias tells knip nothing.** A package reached only through `resolve.alias` reads as undeclared. Repeat the alias in the `paths` of your `tsconfig`, so that the compiler and the bundler agree. Or name the package in `knip.ignoreDependencies`, with the alias as the reason.

## An Astro app

When `vite` is a function, it is called as a dev server under test, `{ command: 'serve', mode: 'test', isSsrBuild: false }`. An Astro app therefore hands over its whole pipeline: its plugins, its `import.meta.env` values, its paths:

```typescript
// studio.config.ts of an Astro app: its component project
import { getViteConfig } from 'astro/config';

const component = {
    reason: 'the app builds with Astro, whose config function hands over its pipeline',
    vite: getViteConfig({}, { root: import.meta.dirname }),
};
```

Both arguments are Astro's. It requires the first. The `root` in the second says where to look for `astro.config.*`: without it, Astro looks in the folder the command was run from. It then finds none, warns `Missing pages directory`, and hands back a pipeline without your plugins. Nothing fails at that point, and a component that needed them renders wrong.
