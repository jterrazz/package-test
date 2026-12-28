import { docs } from '@jterrazz/documentation/config';
import { defineConfig, ownPresets } from '@jterrazz/typescript/config';

export default defineConfig({
    docs: { public: true },
    kind: 'library',
    platform: 'node',
    presets: [
        docs(),
        ...ownPresets(import.meta.url, {
            './dist/config.js': 'test',
            './.artifacts/dev/preset.js': 'self',
        }),
    ],
    test: {
        production: {
            imports: {
                'src/chain/paths/runner-module.ts': {
                    'bun:test': 'load the Bun runner only during a Bun test',
                    vitest: 'load the same Vitest instance as the caller',
                    'vitest-mock-extended': 'load deep doubles only in the Vitest runner',
                },
                'src/chain/paths/scratch.ts': {
                    vitest: 'type the hooks that release scratch directories',
                },
                'src/clock/clock.browser.ts': {
                    vitest: 'control time in the browser runner',
                },
                'src/clock/vitest-time.adapter.ts': {
                    vitest: 'type the clock adapter against VitestUtils',
                },
                'src/expectations/goldens/matchers.ts': {
                    vitest: 'register the golden matchers with the active runner',
                },
                'src/index.vitest.ts': {
                    'vitest/config': 'merge the project configuration exposed by the Vitest entry',
                },
                'src/mocks/mock-of.ts': {
                    'vitest-mock-extended': 'type the mock factory and its return values',
                },
                'src/mocks/mock-of.browser.ts': {
                    'vitest-mock-extended': 'build browser doubles',
                },
                'src/services/containers/service-container.adapter.ts': {
                    vitest: 'read container endpoints provided by the project',
                },
                'src/specifications/api/api.project.ts': {
                    'vitest/config': 'define the api project for Vitest',
                },
                'src/specifications/api/routes/ledger.ts': {
                    vitest: 'find the route ledger for the current run',
                },
                'src/specifications/api/routes/route-coverage.global-setup.ts': {
                    'vitest/node': 'type the route coverage setup against the running project',
                },
                'src/specifications/cli/cli.project.ts': {
                    'vitest/config': 'define the cli project for Vitest',
                },
                'src/specifications/cli/process/exec.adapter.ts': {
                    vitest: 'release a spawned process at the end of the test',
                },
                'src/specifications/component/component.project.ts': {
                    '@vitest/browser-playwright':
                        'start component tests with the Playwright provider',
                    'vitest/config': 'define the component project for Vitest',
                },
                'src/specifications/component/golden/commands.ts': {
                    'vitest/node': 'type the browser commands that handle goldens',
                },
                'src/specifications/component/golden/golden.ts': {
                    vitest: 'register and configure browser matchers',
                },
                'src/specifications/component/page/page-runtime.ts': {
                    vitest: 'manage page setup and cleanup',
                    'vitest/browser': 'connect the page runtime to the current browser',
                },
                'src/specifications/component/page/vitest-browser-dom.ts': {
                    vitest: 'bind assertions to the active test',
                    'vitest-browser-react': 'render React in the browser',
                    'vitest/browser': 'use page locators, events and commands',
                },
                'src/specifications/integration/integration.project.ts': {
                    'vitest/config': 'define the integration project for Vitest',
                },
                'src/specifications/job/job.project.ts': {
                    'vitest/config': 'define the job project for Vitest',
                },
                'src/specifications/lint/lint.project.ts': {
                    'vitest/config': 'define the lint project for Vitest',
                },
                'src/specifications/lint/rule-tester.ts': {
                    vitest: 'type the suites and cases that exercise lint rules',
                },
                'src/specifications/mobile/mobile.project.ts': {
                    'vitest/config': 'define the mobile project for Vitest',
                },
                'src/specifications/mobile/server/appium-server.ts': {
                    vitest: 'read the Appium endpoint for the project',
                },
                'src/specifications/mobile/session/mobile-session.global-setup.ts': {
                    vitest: 'type the context shared with the mobile workers',
                    'vitest/node': 'type the mobile session setup against the running project',
                },
                'src/specifications/mobile/session/session-ledger.ts': {
                    vitest: 'read the ledger provided by mobile setup',
                },
                'src/specifications/website/browser/playwright.adapter.ts': {
                    playwright: 'launch and manage browser sessions for the website specification',
                },
                'src/specifications/website/browser/website-visitor.ts': {
                    playwright: 'type page and locator operations for website visits',
                },
                'src/specifications/website/website.project.ts': {
                    'vitest/config': 'define the website project for Vitest',
                },
                'src/stubs/delivery/browser-page/msw-worker.adapter.ts': {
                    msw: 'build handlers for the browser',
                    'msw/browser': 'start the worker that intercepts requests',
                },
                'src/stubs/delivery/browser-page/worker-script.ts': {
                    'msw/mockServiceWorker.js': 'serve the exact worker script installed with MSW',
                },
                'src/stubs/delivery/msw-handlers.ts': {
                    msw: 'type the request handlers shared across runtimes',
                },
                'src/stubs/delivery/same-process/stub-server.ts': {
                    msw: 'build handlers for Node',
                    'msw/node': 'start the server that intercepts requests',
                },
                'src/vitest/preset.ts': {
                    'vitest/config': 'merge project defaults into the runner preset',
                },
                'src/vitest/project.ts': {
                    'vitest/config': 'construct and merge Vitest projects',
                },
                'src/vitest/unit.project.ts': {
                    'vitest/config': 'type the unit project',
                },
            },
        },
        projects: {
            cli: {
                literate: {
                    include: ['specs/cli/run/*.spec.yaml'],
                    runner: './specs/cli/literate-cli.specification.ts',
                },
                reason: 'the documents under run/ drive the literate specimen through its own runner, and those under env/ and fixture/ are the input of the specs proving those keys; the Go specimen is built once per run, since every runner module runs again before each file of every worker',
                setup: ['specs/cli/__setup__/go/per-run.ts'],
            },
            component: {
                clock: '2026-01-02T03:04:05.000Z',
                locale: 'fr-FR',
                reason: 'the component specs prove each option of the project reaches the page (clock, locale, zone, viewport, wrap and vite pipeline) and render this package as its browser build',
                root: 'specs/component',
                timezone: 'Europe/Paris',
                viewport: { height: 640, width: 1024 },
                vite: {
                    optimizeDeps: { include: ['react-router', '@jterrazz/typescript/rules'] },
                    resolve: {
                        alias: [
                            {
                                find: '@jterrazz/test/services',
                                replacement: './dist/browser/services.js',
                            },
                            {
                                find: '@jterrazz/test/stubs',
                                replacement: './dist/browser/stubs.js',
                            },
                            { find: '@jterrazz/test', replacement: './dist/browser/index.js' },
                        ],
                    },
                },
                wrap: './wrap/providers.tsx',
            },
            mobile: {
                reason: 'the mobile specs run against an Appium double the whole run shares, unless a real server is named, and the double gives each worker its session an app of its own, so its files run in parallel; `make test-mobile` runs them in turn on its one simulator',
                serial: false,
                setup: ['specs/__setup__/appium/per-run.ts'],
            },
        },
    },
    typescript: {
        mutation: {
            exclude: {
                'src/chain/paths/__tests__/temp-root.global-setup.test.ts':
                    "the temp root is the run's own, and cannot judge a mutant",
            },
            ignore: {
                'src/specifications/website/browser/page-scripts.ts':
                    'the functions Playwright serialises into the page, where the helpers an instrumented copy calls do not exist: a mutated build throws before it reads or seeds anything; module test and specs/website judge them',
            },
        },
        roots: {
            schema: {
                reason: 'the JSON Schema of a `<case>.spec.yaml` document, published as `@jterrazz/test/schema` and written byte for byte by `npm run docs`',
                verbatim: true,
            },
        },
        tsconfig: {
            compilerOptions: {
                paths: {
                    '@jterrazz/test': ['./src/index.browser.ts'],
                    '@jterrazz/test/services': ['./src/index.services.browser.ts'],
                    '@jterrazz/test/stubs': ['./src/index.stubs.browser.ts'],
                },
            },
            reason: 'the component tests import the package by its public name, typed from the browser source',
        },
    },
});
