import { originalOf } from '@jterrazz/typescript/rules';
import {
    existsSync,
    mkdirSync,
    mkdtempDisposableSync,
    readdirSync,
    readFileSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { extractTarball } from '../../../__tests__/tarball.fixtures.js';
import type { DocBlock } from '../docs-typecheck.js';
import {
    extractTypescriptBlocks,
    isFrameworkBlock,
    typecheckDocBlocks,
} from '../docs-typecheck.js';

const ROOT = originalOf(resolve(import.meta.dirname, '../../../..'));
const DOCS = resolve(ROOT, 'docs');
const README = resolve(ROOT, 'README.md');
const SKILL = resolve(ROOT, 'skills/studio-test/SKILL.md');
const TSC_BIN = resolve(ROOT, 'node_modules/tsrs/bin/tsrs');
const CACHE = resolve(ROOT, 'node_modules/.cache');

// invariant: the skill ships samples too, so it is guarded with the pages and the README.
function frameworkBlocks(): DocBlock[] {
    const markdowns: string[] = [readFileSync(README, 'utf8'), readFileSync(SKILL, 'utf8')];
    for (const entry of readdirSync(DOCS, { recursive: true })) {
        const file = String(entry);
        if (file.endsWith('.md') && !file.startsWith('decisions')) {
            markdowns.push(readFileSync(resolve(DOCS, file), 'utf8'));
        }
    }
    return markdowns.flatMap((markdown) =>
        extractTypescriptBlocks(markdown).filter(isFrameworkBlock),
    );
}

// outside: awaiting a non-promise is legal for `tsc`, but the toolchain's `await-thenable` refuses it in every consumer. A component's accessors are absent: their capture crosses the browser seam.
const SYNC_SUBJECTS = ['error', 'json', 'response', 'stderr', 'stdout', 'value'];
describe('docs-typecheck', () => {
    const scratch = mkdtempDisposableSync(resolve(tmpdir(), 'docs-tarball-'));
    const packageDir = extractTarball(ROOT, scratch.path);

    afterAll(() => {
        scratch.remove();
    });

    test('docs-typecheck — block selection — keeps a framework block, drops an app-code block', () => {
        // Given - one block importing only the framework, one importing app code
        const framework = { code: "import { specification } from '@jterrazz/test';\n", jsx: false };
        const appCode = { code: "import { createApp } from '../src/app.js';\n", jsx: false };

        // Then - only the framework block is selected
        expect(isFrameworkBlock(framework)).toBe(true);
        expect(isFrameworkBlock(appCode)).toBe(false);
    });

    test('docs-typecheck — block selection — keeps a block importing a published subpath alone', () => {
        // Given - a stub sample, whose builders come from the stubs subpath
        const stubs = { code: "import { http } from '@jterrazz/test/stubs';\n", jsx: false };
        const unpublished = { code: "import { x } from '@jterrazz/test/internal';\n", jsx: false };

        // Then - the published subpath is the framework; a path the package does not publish is not
        expect(isFrameworkBlock(stubs)).toBe(true);
        expect(isFrameworkBlock(unpublished)).toBe(false);
    });

    test('docs-typecheck — the package entry and its subpaths resolve as written', () => {
        // Given - the package root and two subpaths with different exports
        const code = [
            "import { specification } from '@jterrazz/test';",
            "import { postgres } from '@jterrazz/test/services';",
            'import { http } from "@jterrazz/test/stubs";',
        ].join('\n');

        // Then - each entry supplies the declaration the example imports
        mkdirSync(CACHE, { recursive: true });
        const result = typecheckDocBlocks({
            blocks: [{ code, jsx: false }],
            cacheDir: CACHE,
            packageDir,
            tscBin: TSC_BIN,
        });
        expect(result).toStrictEqual({ blocks: 1, ok: true, output: '' });
    }, 60_000);

    test('docs-typecheck — a private module cannot stand in for a published subpath', () => {
        // Given - a real file outside the package exports
        const code = "import { postgres } from '@jterrazz/test/dist/services.js';";

        // Then - a consumer cannot import it by its path
        mkdirSync(CACHE, { recursive: true });
        const result = typecheckDocBlocks({
            blocks: [{ code, jsx: false }],
            cacheDir: CACHE,
            packageDir,
            tscBin: TSC_BIN,
        });
        expect(result.ok).toBe(false);
        expect(result.output).toContain('@jterrazz/test/dist/services.js');
    }, 60_000);

    test('docs-typecheck — the published samples typecheck — every framework code block compiles against the packed declarations', () => {
        // Given - the framework-only ```typescript and ```tsx blocks across docs/
        const blocks = frameworkBlocks();
        expect(blocks.length).toBeGreaterThan(0);
        // And - the rendered examples are among them: a chapter whose examples
        // are all JSX must not be the one this guard silently skips
        expect(blocks.some((block) => block.jsx)).toBe(true);
        // And - so are the mobile samples: the specification no CI provisions is the
        // one whose samples nothing else would ever compile
        expect(blocks.some((block) => block.code.includes('specification.mobile'))).toBe(true);

        // Then - tsrs --noEmit accepts them all (no drift from the real API)
        mkdirSync(CACHE, { recursive: true });
        const result = typecheckDocBlocks({
            blocks,
            cacheDir: CACHE,
            packageDir,
            tscBin: TSC_BIN,
        });
        expect(result.output).toBe('');
        expect(result.ok).toBe(true);
    }, 60_000);

    test('docs-typecheck — the published samples typecheck — a broken imported declaration is rejected', () => {
        // Given - a sound example and an error that lives only in the declaration it loads
        mkdirSync(CACHE, { recursive: true });
        using folder = mkdtempDisposableSync(resolve(CACHE, 'broken-declaration-'));
        writeFileSync(
            resolve(folder.path, 'index.d.ts'),
            'export declare const model: UnknownExampleType;\n',
        );

        // When - the documentation checker compiles the example
        const result = typecheckDocBlocks({
            blocks: [
                { code: "import { model } from '@jterrazz/test';\nvoid model;\n", jsx: false },
            ],
            cacheDir: folder.path,
            packageDir: folder.path,
            tscBin: TSC_BIN,
        });

        // Then - it reports the broken type in the declaration
        expect(result.ok).toBe(false);
        expect(result.output).toContain('UnknownExampleType');
    }, 60_000);

    test('docs-typecheck — the published samples typecheck — a framework block that drifts from the API is rejected', () => {
        // Given - a framework block with a type error (the drift this guard exists to catch)
        const drifted: DocBlock = {
            code: "import { specification } from '@jterrazz/test';\nconst count: number = 'not a number';\nvoid specification;\nvoid count;\n",
            jsx: false,
        };

        // Then - the checker bites: it fails with a real diagnostic (proves the green run above is a genuine typecheck, not a vacuous pass)
        mkdirSync(CACHE, { recursive: true });
        const result = typecheckDocBlocks({
            blocks: [drifted],
            cacheDir: CACHE,
            packageDir,
            tscBin: TSC_BIN,
        });
        expect(result.ok).toBe(false);
        expect(result.output).not.toBe('');
    }, 60_000);

    // invariant: `toBeEmpty()` is a table's matcher, and a table's is async.

    test('docs-typecheck — the corpus does not await a sync matcher — no page writes `await expect(result.<sync>).toMatch(file(`', () => {
        // Given - every page a consumer is routed to
        const pages = [
            { name: 'README.md', text: readFileSync(README, 'utf8') },
            { name: 'SKILL.md', text: readFileSync(SKILL, 'utf8') },
            ...readdirSync(DOCS)
                .filter((file) => file.endsWith('.md'))
                .map((file) => ({ name: file, text: readFileSync(resolve(DOCS, file), 'utf8') })),
        ];

        // Then - none of them awaits a matcher the compiler types as sync
        const offenders = pages.flatMap(({ name, text }) =>
            SYNC_SUBJECTS.filter((subject) =>
                text.includes(`await expect(result.${subject}).toMatch(file(`),
            ).map((subject) => `${name}: await expect(result.${subject}).toMatch(file(`),
        );
        expect(offenders, 'the toolchain refuses this as await-thenable').toStrictEqual([]);
    });

    test('docs-typecheck — harness — the tsrs binary and docs directory are present', () => {
        // Given - the repo layout
        // Then - the meta-test can actually run over every published surface
        expect(existsSync(TSC_BIN)).toBe(true);
        expect(existsSync(DOCS)).toBe(true);
        expect(existsSync(README)).toBe(true);
    });
});
