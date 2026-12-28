import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// invariant: only blocks importing the framework plus resolvable neighbours are checked: a block importing app code illustrates the consumer's code and cannot resolve.

const ALLOWED_NEIGHBOURS = new Set([
    '@jterrazz/typescript/config',
    'react',
    'vitest',
    'vitest/config',
]);

const FRAMEWORK_SPECIFIER = '@jterrazz/test';

const FRAMEWORK_ENTRIES = new Set([
    FRAMEWORK_SPECIFIER,
    '@jterrazz/test/config',
    '@jterrazz/test/oxlint',
    '@jterrazz/test/services',
    '@jterrazz/test/stubs',
    '@jterrazz/test/vitest',
]);

const isFramework = (source: string): boolean => FRAMEWORK_ENTRIES.has(source);
const TYPESCRIPT_BLOCK = /```(?<language>typescript|tsx)\n(?<code>[\s\S]*?)```/gu;
const IMPORT_SOURCE = /(?:import|export)[^\n]*?\bfrom\s+['"](?<source>[^'"]+)['"]/gu;
const TEST_GLOBAL = /\b(?:expect|describe|test|it|beforeAll|afterAll|beforeEach|afterEach)\s*\(/u;

export type DocBlock = { code: string; jsx: boolean };

export function extractTypescriptBlocks(markdown: string): DocBlock[] {
    return [...markdown.matchAll(TYPESCRIPT_BLOCK)].map((match) => ({
        code: match.groups?.code ?? '',
        jsx: match.groups?.language === 'tsx',
    }));
}

function importSources(code: string): string[] {
    return [...code.matchAll(IMPORT_SOURCE)].map((match) => match.groups?.source ?? '');
}

export function isFrameworkBlock(block: DocBlock): boolean {
    const { code } = block;
    const sources = importSources(code);
    if (!sources.some(isFramework)) {
        return false;
    }
    const importsResolve = sources.every(
        (source) =>
            isFramework(source) || source.startsWith('node:') || ALLOWED_NEIGHBOURS.has(source),
    );
    // outside: a fragment leaning on vitest globals it never imports is prose: checking it would only raise phantom TS2304s.
    const selfContained = !TEST_GLOBAL.test(code) || sources.includes('vitest');
    return importsResolve && selfContained;
}

export type DocTypecheckResult = { blocks: number; ok: boolean; output: string };

/** The scratch project lives under `cacheDir`, inside the repository, so type resolution walks up to its `node_modules`. */
export function typecheckDocBlocks(options: {
    blocks: DocBlock[];
    cacheDir: string;
    packageDir: string;
    tscBin: string;
}): DocTypecheckResult {
    const { blocks, cacheDir, packageDir, tscBin } = options;
    if (blocks.length === 0) {
        return { blocks: 0, ok: true, output: '' };
    }
    const dir = mkdtempSync(join(cacheDir, 'docs-typecheck-'));
    try {
        // invariant: resolve the original imports through the installed package's exports, including its type declarations.
        writeFileSync(join(dir, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
        const modules = join(dir, 'node_modules');
        mkdirSync(join(modules, '@jterrazz'), { recursive: true });
        symlinkSync(packageDir, join(modules, FRAMEWORK_SPECIFIER), 'dir');
        for (const [index, block] of blocks.entries()) {
            writeFileSync(join(dir, `block-${index}.${block.jsx ? 'tsx' : 'ts'}`), block.code);
        }
        writeFileSync(
            join(dir, 'tsconfig.json'),
            JSON.stringify({
                compilerOptions: {
                    esModuleInterop: true,
                    jsx: 'react-jsx',
                    module: 'ESNext',
                    moduleResolution: 'Bundler',
                    noEmit: true,
                    resolveJsonModule: true,
                    strict: true,
                    target: 'ESNext',
                    types: ['node'],
                },
                include: ['block-*.ts', 'block-*.tsx'],
            }),
        );
        try {
            execFileSync(process.execPath, [tscBin, '--project', dir], {
                encoding: 'utf8',
                stdio: 'pipe',
            });
            return { blocks: blocks.length, ok: true, output: '' };
        } catch (error) {
            const streamOf = (key: 'stderr' | 'stdout'): string =>
                typeof error === 'object' && error !== null && key in error
                    ? String(Reflect.get(error, key) ?? '')
                    : '';
            return {
                blocks: blocks.length,
                ok: false,
                output: `${streamOf('stdout')}${streamOf('stderr')}`.trim(),
            };
        }
    } finally {
        rmSync(dir, { force: true, recursive: true });
    }
}
