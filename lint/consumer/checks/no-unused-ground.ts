import {
    blankComments,
    isGroundFolder,
    SETUP_FOLDER,
    treeEntries,
} from '@jterrazz/typescript/rules';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { isNode, stringValue, walk } from '../../kit/project/ast.js';
import { parseProgram } from '../../kit/project/module-parser.js';
import { testsFoldersOf } from '../../kit/project/module-tests.js';
import { documentPaths, parseSpecDocument } from '../../kit/project/spec-document.js';
import { SPEC_EXTENSION } from '../../kit/project/spec-grammar.js';
import { specsAnchor } from '../../kit/project/specs-anchor.js';
import { isModuleName } from '../../kit/project/specs-modules.js';
import {
    findPools,
    isConventionalSubdir,
    isReferrer,
    isWithin,
    listDirs,
    listFiles,
    listReaders,
    readText,
    specsRootOfPool,
} from '../../kit/project/tree.js';
import type { Spotted } from './checker.js';

// invariant: read through the runner's own parser, so the two channels cannot disagree; an unparseable file vouches for nothing (`document-follows-its-grammar` reports it).
function collectSpecLiterals(path: string, text: string): Set<string> {
    try {
        const document = parseSpecDocument(text, path);
        return new Set(documentPaths(document).map((named) => named.path));
    } catch {
        return new Set();
    }
}

// invariant: over-collection only ever hides a dead-fixture finding, so a greedy regex is safe as the fallback for a source the parser refuses.
const STRING_LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`$\\]|\\.)*`/gu;

function scannedLiterals(text: string): Set<string> {
    return new Set([...text.matchAll(STRING_LITERAL)].map(([literal]) => literal.slice(1, -1)));
}

// invariant: read from the syntax tree: a scan of quotes can pair a quote inside a template's hole with one far below it, and lose every literal in between.
function collectLiterals(file: string, text: string): Set<string> {
    const program = parseProgram(file, text);
    if (!isNode(program)) {
        return scannedLiterals(text);
    }
    const found = new Set<string>();
    walk(program, (node) => {
        const value = stringValue(node);
        if (value !== undefined) {
            found.add(value);
        }
    });
    return found;
}

/** The hole is unreadable but its static ends are not: an entry matching the prefix and suffix could be asked for by the table, which is all `no-unused-ground` needs. */
export type LiteralPattern = { directory: string; prefix: string; suffix: string };

const TEMPLATE_WITH_HOLE = /`(?:[^`\\]|\\.)*\$\{(?:[^`\\]|\\.)*`/gu;

function collectLiteralPatterns(text: string, from: string): LiteralPattern[] {
    return [...text.matchAll(TEMPLATE_WITH_HOLE)]
        .map(([template]) => {
            const body = template.slice(1, -1);
            const before = body.slice(0, body.indexOf('${'));
            const cut = before.lastIndexOf('/');
            const tail = body.slice(body.lastIndexOf('}') + 1);
            return {
                directory: resolve(from, before.slice(0, Math.max(cut, 0))),
                prefix: before.slice(cut + 1),
                suffix: tail.slice(0, tail.search(/\/|$/u)),
            };
        })
        .filter(({ prefix, suffix }) => prefix !== '' || suffix !== '');
}

// invariant: an entry is referenced by the path that reaches it, never by a literal that merely spells its name.
type References = { paths: Set<string>; patterns: LiteralPattern[] };

// invariant: a source's literals are read word by word from the file and from the project root too: a path may be bound to a name first, or run by a process service (`node specs/__fixtures__/app/server.mjs`).
function pathsNamedBy(file: string, raw: string, source: string): string[] {
    const from = dirname(file);
    if (file.endsWith(SPEC_EXTENSION)) {
        return [...collectSpecLiterals(file, raw)].map((literal) => resolve(from, literal));
    }
    const anchor = specsAnchor(file);
    const bases = anchor === undefined ? [from] : [from, dirname(anchor.directory)];
    return [...collectLiterals(file, source)].flatMap((literal) =>
        literal.split(/\s/u).flatMap((word) => bases.map((base) => resolve(base, word))),
    );
}

// invariant: a path into a fixture names the entry under its ground folder, including an outer fixture that holds its own project.
function namedEntries(file: string, paths: readonly string[]): Set<string> {
    const absolute = isAbsolute(file);
    const entries = new Set<string>();
    for (const path of paths) {
        const parts = path.split(sep);
        for (const [index, part] of parts.entries()) {
            if (isGroundFolder(part)) {
                const resolved = parts.slice(0, index + 2).join(sep);
                const entry = absolute ? resolved : relative(process.cwd(), resolved);
                if (entry === path || isWithin(entry, path)) {
                    entries.add(entry);
                }
            }
        }
    }
    return entries;
}

type ReadReferences = (files: readonly string[]) => References;

// invariant: a reader can serve a domain and several pools. Keep its references for this check alone.
function readerForPass(): ReadReferences {
    const byFile = new Map<string, References>();
    return (files) => {
        const paths = new Set<string>();
        const patterns: LiteralPattern[] = [];
        for (const file of files) {
            let references = byFile.get(file);
            if (references === undefined) {
                const raw = readText(file);
                const source = blankComments(raw);
                references = {
                    paths: namedEntries(file, pathsNamedBy(file, raw, source)),
                    patterns: collectLiteralPatterns(source, dirname(file)),
                };
                byFile.set(file, references);
            }
            for (const path of references.paths) {
                paths.add(path);
            }
            patterns.push(...references.patterns);
        }
        return { paths, patterns };
    };
}

function entryReferenced(path: string, references: References): boolean {
    if (references.paths.has(path)) {
        return true;
    }
    const name = basename(path);
    for (const pattern of references.patterns) {
        if (
            pattern.directory === dirname(path) &&
            name.startsWith(pattern.prefix) &&
            name.endsWith(pattern.suffix)
        ) {
            return true;
        }
    }
    return false;
}

function groundSubdirsOf(dir: string): string[] {
    const ignored = basename(dir) === 'specs' || basename(dir) === SETUP_FOLDER;
    if (ignored) {
        return [];
    }
    try {
        return treeEntries(dir)
            .filter(
                (entry) =>
                    entry.isDirectory() &&
                    isGroundFolder(entry.name) &&
                    isConventionalSubdir(join(dir, entry.name)),
            )
            .map((entry) => entry.name);
    } catch {
        return [];
    }
}

function unreferencedEntries(
    rootDir: string,
    dir: string,
    groundSubdirs: readonly string[],
    references: References,
): Spotted[] {
    return groundSubdirs.flatMap((sub) => {
        const subPath = join(dir, sub);
        return treeEntries(subPath)
            .filter((entry) => !entryReferenced(join(subPath, entry.name), references))
            .map((entry) => ({
                path: relative(rootDir, join(subPath, entry.name)),
                line: 1,
                fix: `delete ${sub}/${entry.name}, or name it from the test that stands on it`,
                found: `${sub}/${entry.name}, which no test of ${basename(dir)} names`,
                rule: 'no-unused-ground',
            }));
    });
}

function checkDomain(rootDir: string, dir: string, referencesOf: ReadReferences): Spotted[] {
    const groundSubdirs = groundSubdirsOf(dir);
    if (groundSubdirs.length === 0) {
        return [];
    }
    const readers = listFiles(
        dir,
        (path) => isModuleName(basename(path)) || isReferrer(basename(path)),
    );
    // invariant: a domain owns 1..n `<aspect>.test.ts` (`specs-at-declared-depth`'): its ground is dead only when it carries no test at all.
    if (!readers.some((file) => isReferrer(basename(file)))) {
        return [
            {
                path: relative(rootDir, dir),
                line: 1,
                fix: `write the test that stands on ${groundSubdirs.join(', ')}, or delete the folder`,
                found: `a domain folder holding ${groundSubdirs.join(', ')} and no test or document`,
                rule: 'no-unused-ground',
            },
        ];
    }
    return unreferencedEntries(rootDir, dir, groundSubdirs, referencesOf(readers));
}

export function checkNoUnusedGround(rootDir: string): Spotted[] {
    const referencesOf = readerForPass();
    return [
        ...listDirs(rootDir).flatMap((dir) => checkDomain(rootDir, dir, referencesOf)),
        // invariant: the ground of a module test's `__tests__/` is dead like a specification's when no test of that folder names it.
        ...testsFoldersOf(dirname(rootDir)).flatMap((dir) =>
            checkDomain(rootDir, dir, referencesOf),
        ),
        ...checkPoolFixtures(rootDir, referencesOf),
    ];
}

function checkPoolFixtures(rootDir: string, referencesOf: ReadReferences): Spotted[] {
    const byRoot = new Map<string, References>();
    const violations: Spotted[] = [];
    for (const pool of findPools(rootDir)) {
        const specsRoot = specsRootOfPool(pool);
        // invariant: a reference made from inside the pool is left out, as the walk never enters ground: a dead entry cannot vouch for another.
        let references = byRoot.get(specsRoot);
        if (references === undefined) {
            references = referencesOf(listReaders(specsRoot));
            byRoot.set(specsRoot, references);
        }
        for (const entry of treeEntries(pool)) {
            if (!entryReferenced(join(pool, entry.name), references)) {
                const relEntry = relative(rootDir, join(pool, entry.name));
                violations.push({
                    path: relEntry,
                    line: 1,
                    fix: `delete ${entry.name}, or name it from the specs that share it`,
                    found: `the pool entry ${entry.name}, which no spec under ${relative(rootDir, specsRoot) || basename(specsRoot)} names`,
                    rule: 'no-unused-ground',
                });
            }
        }
    }
    return violations;
}
