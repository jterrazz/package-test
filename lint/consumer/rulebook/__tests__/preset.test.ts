import type { ArchitectureRule } from '@jterrazz/typescript/config';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

import { SPECIFICATIONS } from '../../../kit/project/specifications.js';
import { recommendedRules } from '../../catalogue/manifest.js';
import { bunOnTests } from '../bun.js';
import { importRulesForSpecifications } from '../import.js';
import { presetSeamLawsApartFrom, TEST_COMMENT_OPENINGS, testPreset } from '../preset.js';
import { vitestOnTests } from '../vitest.js';

const lawNamed = (
    preset: ReturnType<typeof testPreset>,
    name: string,
): ArchitectureRule | undefined => preset.layers?.find((layer) => layer.name === name);

describe('preset', () => {
    test('testPreset — the test preset — hands on its standard as written — the defaults of the test section, beside the file they come from', () => {
        // Given - the preset a repository lists
        const preset = testPreset();

        // Then - its section's defaults are the standard's, named by their file
        const defaults = {
            projects: {
                lint: {
                    isolate: false,
                    reason: 'a lint spec lays its own fixture tree and runs the linters as processes of their own, so a worker runs its files in one module graph',
                },
                unit: {
                    isolate: false,
                    reason: 'a module test leaves no state behind in a module, so a worker runs its files in one module graph',
                },
            },
            specifications: [
                'api',
                'cli',
                'component',
                'integration',
                'job',
                'lint',
                'mobile',
                'website',
            ],
        };
        expect([preset.name, preset.package, preset.settings, preset.origins]).toStrictEqual([
            'test',
            '@jterrazz/test',
            defaults,
            [{ file: 'src/standard/standard.ts', settings: defaults }],
        ]);
    });

    test('testPreset — the test preset — what it holds a repository to — its lint, its checks, its derived vitest config and its debt', () => {
        // Given - the preset a repository lists
        const preset = testPreset();

        // Then - the plugin and its rules, the comment openings it adds, the checker, the editor file, and the section it records
        expect([
            preset.baseline,
            preset.oxlint,
            preset.checker?.label,
            preset.checker?.module.endsWith('checker.js'),
            preset.files,
        ]).toStrictEqual([
            ['test'],
            {
                jsPlugins: ['@jterrazz/test/oxlint'],
                overrides: [importRulesForSpecifications, vitestOnTests],
                rules: {
                    ...recommendedRules,
                    'jterrazz-typescript/comment-states-its-kind': [
                        'error',
                        { openings: [...TEST_COMMENT_OPENINGS] },
                    ],
                },
            },
            'Test Conventions (@jterrazz/test)',
            true,
            {
                'vitest.config.ts': {
                    scope: 'unit',
                    text: "import { vitestConfig } from '@jterrazz/test/vitest';\n\nexport default await vitestConfig(import.meta.url);\n",
                },
            },
        ]);
    });

    test('testPreset — the test preset — on a project bun test runs, derives no vitest config and adds the override of bun’s test files', () => {
        // Given - the preset a repository run by bun test lists
        const preset = testPreset({ runner: 'bun' });

        // Then - the same plugin, rules and checker, every vitest option kept, bun's override after them, and no editor file
        expect([preset.oxlint, preset.checker?.label, preset.files]).toStrictEqual([
            {
                jsPlugins: ['@jterrazz/test/oxlint'],
                overrides: [importRulesForSpecifications, vitestOnTests, bunOnTests],
                rules: {
                    ...recommendedRules,
                    'jterrazz-typescript/comment-states-its-kind': [
                        'error',
                        { openings: [...TEST_COMMENT_OPENINGS] },
                    ],
                },
                settings: { jterrazz: { runner: 'bun' } },
            },
            'Test Conventions (@jterrazz/test)',
            {},
        ]);
    });

    test('testPreset — the test preset — keeps test data out of the sources, and an import to the subpaths the package publishes', () => {
        // Given - the preset a repository lists
        const preset = testPreset();

        // Then - each law states where it reads, what it refuses and the way out
        const shared = lawNamed(preset, 'no-test-to-test-import');
        const fixtures = lawNamed(preset, 'fixtures-imported-by-tests-only');
        const unpublished = lawNamed(preset, 'no-unpublished-subpath');
        expect([fixtures?.fix, fixtures?.from, fixtures?.to]).toStrictEqual([
            'import it from a `*.test.ts` or a file under `__tests__/` only, or move what the file needs into a module of its own',
            {
                pathNot: String.raw`(?:(\.(test\.[cm]?[jt]sx?|spec\.[cm]?[jt]s)$)|((^|/)__tests__/))`,
            },
            { path: String.raw`\.fixtures\.[cm]?[jt]sx?$` },
        ]);
        expect(shared?.fix).toBe(
            'under `specs/`, move what both read into the `__setup__/` of the lowest folder they share; under `src/`, into a `__tests__/<file>.fixtures.ts` for typed input data',
        );
        expect([unpublished?.from, unpublished?.to]).toStrictEqual([
            {},
            { couldNotResolve: true, path: '^@jterrazz/test/' },
        ]);
    });

    test('testPreset — the test preset — a test file imports the runner of neither mode but its own: bun:test is refused on vitest, and bun:test, vitest and jest on bun, where the globals are the vocabulary', () => {
        // Given - the runner law of each mode, and the browser-mode law on bun
        const onBun = lawNamed(testPreset({ runner: 'bun' }), 'no-second-test-runtime-runner');
        const onVitest = lawNamed(testPreset(), 'no-second-test-runtime-runner');
        const browserMode = lawNamed(
            testPreset({ runner: 'bun' }),
            'no-second-test-runtime-browser-mode',
        );

        // Then - each law names its packages, and on bun no package is named by both
        expect([onBun?.fix, onBun?.to, onVitest?.fix, onVitest?.to, browserMode?.to]).toStrictEqual(
            [
                '`bun test` puts `describe`, `test`, `expect` and `vi` in scope of a test file: write them with no import, since a `bun:test` import takes those globals away and no rule reads a call it brings',
                {
                    path: '(?:((^|/)node_modules/bun:test([./]|$)|^bun:test([./]|$))|((^|/)node_modules/vitest([./]|$)|^vitest([./]|$))|((^|/)node_modules/@vitest/[^/]*([./]|$)|^@vitest/[^/]*([./]|$))|((^|/)node_modules/jest([./]|$)|^jest([./]|$))|((^|/)node_modules/@jest/[^/]*([./]|$)|^@jest/[^/]*([./]|$)))',
                },
                'vitest is the runner this vocabulary speaks: `test`, `expect` and `vi` come from it',
                {
                    path: '(?:((^|/)node_modules/jest([./]|$)|^jest([./]|$))|((^|/)node_modules/@jest/[^/]*([./]|$)|^@jest/[^/]*([./]|$))|((^|/)node_modules/bun:test([./]|$)|^bun:test([./]|$)))',
                },
                {
                    path: '(?:((^|/)node_modules/vitest-browser-[^/]*([./]|$)|^vitest-browser-[^/]*([./]|$)))',
                },
            ],
        );
    });

    test('testPreset — the test preset — holds a test file, and a test file alone, to importing no other test, whatever its runner', () => {
        // Given - the test-to-test law of each mode
        const name = 'no-test-to-test-import';

        // Then - it reads from the test files and reaches the module tests, on vitest and on bun alike
        const expected = {
            from: { path: String.raw`\.(test\.[cm]?[jt]sx?|spec\.[cm]?[jt]s)$` },
            to: { path: String.raw`\.test\.[cm]?[jt]sx?$` },
        };
        expect(
            [testPreset(), testPreset({ runner: 'bun' })].map((preset) => {
                const law = lawNamed(preset, name);
                return { from: law?.from, to: law?.to };
            }),
        ).toStrictEqual([expected, expected]);
    });

    test('testPreset — the test preset — derives the test projects of a tree for doctor to show', () => {
        // Given - a tree holding a module test and the api specs
        const root = mkdtempSync(join(tmpdir(), 'test-preset-'));
        mkdirSync(join(root, 'src/__tests__'), { recursive: true });
        mkdirSync(join(root, 'specs/api'), { recursive: true });
        writeFileSync(join(root, 'src/__tests__/orders.test.ts'), '');

        // Then - the projects the vitest config builds from it
        expect(testPreset().derive?.(root)).toStrictEqual({
            projects: { api: {}, unit: { roots: ['src'] } },
        });
    });

    test('testPreset — the test preset — names as knip entries the wrap files its projects load by path, each from its project root', () => {
        // Given - a component project rooted in a member, one at the repository root, one wrapping nothing, a malformed one, and a section declaring no project
        const section = {
            projects: {
                broken: 'component',
                component: { root: 'apps/web', wrap: './src/frame.tsx' },
                plain: { roots: ['src'] },
                site: { wrap: 'src/../frame.tsx' },
            },
        };

        // Then - each wrap file under its root, normalised, and nothing for the others
        expect([
            testPreset().entries?.(section, '/nowhere'),
            testPreset().entries?.({}, '/nowhere'),
        ]).toStrictEqual([['apps/web/src/frame.tsx', 'frame.tsx'], []]);
    });

    test('testPreset — the test preset — names as entries the specification modules only documents bind, and as loaded the peers its projects drive', () => {
        // Given - a tree with a cli folder holding its specification module, an api folder without one, a website folder and a mobile folder
        const root = mkdtempSync(join(tmpdir(), 'test-preset-loaded-'));
        for (const folder of ['cli', 'api', 'website', 'mobile']) {
            mkdirSync(join(root, 'specs', folder), { recursive: true });
        }
        writeFileSync(join(root, 'specs/cli/cli.specification.ts'), '');
        const bare = mkdtempSync(join(tmpdir(), 'test-preset-bare-'));
        mkdirSync(join(bare, 'src/__tests__'), { recursive: true });
        writeFileSync(join(bare, 'src/__tests__/orders.test.ts'), '');

        // Then - the module that exists is an entry, the mobile's and the website's peers are loaded, the component's are not asked for, and a tree of module tests loads none
        expect([
            testPreset().entries?.({}, root),
            testPreset().loadedPackages?.(root),
            testPreset().loadedPackages?.(bare),
        ]).toStrictEqual([
            ['specs/cli/cli.specification.ts'],
            ['appium', 'webdriverio', '@vitest/browser-playwright', 'playwright'],
            [],
        ]);
    });

    test('testPreset — on bun the package that types the runner’s globals is loaded by name, after the peers of the projects, and on vitest it is not', () => {
        // Given - a tree with a website folder, and a tree of module tests
        const root = mkdtempSync(join(tmpdir(), 'test-preset-bun-loaded-'));
        mkdirSync(join(root, 'specs/website'), { recursive: true });
        const bare = mkdtempSync(join(tmpdir(), 'test-preset-bun-bare-'));

        // Then - `bun-types` is loaded wherever the runner is bun, since the tsconfig names `bun-types/test-globals` and no module imports it
        expect([
            testPreset({ runner: 'bun' }).loadedPackages?.(root),
            testPreset({ runner: 'bun' }).loadedPackages?.(bare),
            testPreset().loadedPackages?.(root),
        ]).toStrictEqual([
            ['@vitest/browser-playwright', 'playwright', 'bun-types'],
            ['bun-types'],
            ['@vitest/browser-playwright', 'playwright'],
        ]);
    });

    test('testPreset — the specification folders the checker holds a runner to are among those its standard files specs under', () => {
        // Given - the folders the standard names
        const named = testPreset().settings?.specifications;
        const filed = new Set(Array.isArray(named) ? named.map(String) : []);

        // Then - every specification the checker asks a runner of is one: the standard is the wider list and the owner of the names
        expect([...SPECIFICATIONS].filter((name) => !filed.has(name))).toStrictEqual([]);
    });

    test('presetSeamLawsApartFrom — each seam a test may not reach names, in its fix, what replaces it', () => {
        // Given - every seam's law
        const laws = presetSeamLawsApartFrom(
            ['renderer', 'browser-mode', 'runner', 'browser', 'simulator'],
            'nothing',
        );

        // Then - the fix of each, whole
        expect(Object.fromEntries(laws.map(({ fix, name }) => [name, fix]))).toStrictEqual({
            'no-second-test-runtime-browser':
                'the website specification drives the browser: `specification.website()` owns the page, and the peer is its',
            'no-second-test-runtime-browser-mode':
                'Browser Mode is the seam, not the surface: `component.render()` owns the locators, the visitor and the ARIA tree',
            'no-second-test-runtime-renderer':
                '`component.render()` and the element vocabulary render in a real browser: the queries are the same nouns, and they run against what ships',
            'no-second-test-runtime-runner':
                'vitest is the runner this vocabulary speaks: `test`, `expect` and `vi` come from it',
            'no-second-test-runtime-simulator':
                'the mobile specification drives the simulator: `specification.mobile()` owns the session, and the peers are its',
        });
    });

    test('presetSeamLawsApartFrom — a seam law reaches its packages wherever they install, from the files that run a test, and the preset states it with no exception', () => {
        // Given - a wildcard seam, a seam read from module tests alone, and the preset's own law
        const [renderer, stringRenderer] = presetSeamLawsApartFrom(
            ['renderer', 'string-renderer'],
            'NOT',
        );
        const law = testPreset().layers?.find(
            (layer) => (layer as { name?: string }).name === 'no-second-test-runtime-renderer',
        );

        // Then - each source and target pattern, whole
        expect([renderer?.from, renderer?.to]).toStrictEqual([
            { path: String.raw`\.(test\.tsx?|spec\.ts|specification\.tsx?)$`, pathNot: 'NOT' },
            {
                path: '(?:((^|/)node_modules/@testing-library/[^/]*([./]|$)|^@testing-library/[^/]*([./]|$)))',
            },
        ]);
        expect([stringRenderer?.from, stringRenderer?.to]).toStrictEqual([
            { path: String.raw`\.test\.ts$`, pathNot: 'NOT' },
            { path: '(?:((^|/)node_modules/react-dom/server([./]|$)|^react-dom/server([./]|$)))' },
        ]);
        expect((law as undefined | { from?: unknown })?.from).toStrictEqual({
            path: String.raw`\.(test\.tsx?|spec\.ts|specification\.tsx?)$`,
        });
    });

    test('only an opted-in preset supplies source roots and tells how to fix an import', () => {
        // Given - a product that enables local examples
        const preset = testPreset({ productExamples: true });
        const rule = lawNamed(preset, 'product-examples-outside-production');

        // Then - the default stays untouched and the product gets an actionable hint
        expect(rule?.fix).toBe(
            'pass values and callbacks into production components from a development entry',
        );
        expect(preset).toHaveProperty('productExamples', true);
        expect(lawNamed(testPreset(), 'product-examples-outside-production')).toBeUndefined();
        expect(testPreset()).not.toHaveProperty('productExamples');
    });

    test('only development examples can read shared product fixtures', () => {
        // Given - the product opts into local declarations
        const preset = testPreset({ productExamples: true });
        // When - a dependency enters the example tree
        const rule = lawNamed(preset, 'product-examples-outside-production');
        const blocked = (from: string, to: string) =>
            new RegExp(String(rule?.to.path), 'u').test(to) &&
            !new RegExp(String(rule?.from.pathNot), 'u').test(from);
        // Then - production cannot load a fixture through a barrel or a story
        expect(blocked('src/index.ts', 'src/item/card.ts')).toBe(false);
        expect(blocked('src/index.ts', 'src/item/__fixtures__/items.ts')).toBe(true);
        expect(blocked('src/item.tsx', 'src/item/__design__/item.design.tsx')).toBe(true);
        expect(
            blocked('src/item/__design__/item.design.tsx', 'src/item/__fixtures__/items.ts'),
        ).toBe(false);
        expect(blocked('src/item/__tests__/item.test.tsx', 'src/item/__fixtures__/items.ts')).toBe(
            false,
        );
    });
});
