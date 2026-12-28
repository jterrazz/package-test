import {
    GROUND_FOLDERS,
    moveKeepingHistory,
    treeEntries,
    treeKind,
} from '@jterrazz/typescript/rules';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

import { repointFiles } from '../../kit/checker/repoint.js';
import { moduleTestsOf } from '../../kit/project/module-tests.js';
import { SPEC_EXTENSION } from '../../kit/project/spec-grammar.js';
import {
    findSpecsRoots,
    isConventionalSubdir,
    isDir,
    listDirs,
    listFiles,
    lowestCommonFolder,
    reservedFolderOf,
} from '../../kit/project/tree.js';
import type { Spotted } from './checker.js';

// outside: a tree compares by the listing git keeps, so an ignored file is no difference.
function fingerprintOf(path: string): string | undefined {
    const hash = createHash('sha256');
    const visit = (current: string, below: string): boolean => {
        const entry = lstatSync(current);
        if (entry.isFile()) {
            hash.update(`${below}\0`);
            hash.update(readFileSync(current));
            // Stryker disable next-line StringLiteral,CallExpression: each file's name opens its own record, so the separator after its bytes changes no comparison
            hash.update('\0');
            return true;
        }
        if (!entry.isDirectory()) {
            return false;
        }
        const children = treeEntries(current)
            .map((child) => child.name)
            .toSorted();
        return children.every((name) => visit(join(current, name), `${below}/${name}`));
    };
    // Stryker disable next-line StringLiteral: every entry is walked from the same root name
    if (!visit(path, '')) {
        return undefined;
    }
    // Stryker disable next-line StringLiteral: no file and tree share a digest, whatever their kinds are called
    const kind = isDir(path) ? 'tree' : 'file';
    // Stryker disable next-line StringLiteral: a digest in any encoding compares alike
    const digest = hash.digest('hex');
    return `${kind}:${digest}`;
}

type CopiedGround = {
    // invariant: sorted: the first is the one a fix moves.
    copies: string[];
    fingerprint: string;
    readers: readonly string[];
    rootDir: string;
    // invariant: `null` when the copies go by several names: none of them is the one to keep.
    target: null | string;
};

function leafGroundOf(
    specsRoot: string,
): Map<string, { copies: string[]; fingerprint: string; role: string }> {
    const groups = new Map<string, { copies: string[]; fingerprint: string; role: string }>();
    for (const dir of listDirs(specsRoot)) {
        if (dir === specsRoot) {
            continue;
        }
        for (const role of GROUND_FOLDERS) {
            const ground = join(dir, role);
            if (
                lstatSync(ground, { throwIfNoEntry: false })?.isSymbolicLink() === true ||
                !isConventionalSubdir(ground)
            ) {
                continue;
            }
            for (const entry of treeEntries(ground)) {
                const path = join(ground, entry.name);
                const fingerprint = fingerprintOf(path);
                if (fingerprint === undefined) {
                    continue;
                }
                const key = `${role}\0${fingerprint}`;
                const group = groups.get(key) ?? { copies: [], fingerprint, role };
                group.copies.push(path);
                groups.set(key, group);
            }
        }
    }
    return groups;
}

const SOURCE_FILE = /\.[cm]?[jt]sx?$/u;

function copiedGround(rootDir: string): CopiedGround[] {
    const copied: CopiedGround[] = [];
    for (const specsRoot of findSpecsRoots(rootDir)) {
        let readers: string[] | undefined;
        for (const { copies, fingerprint, role } of leafGroundOf(specsRoot).values()) {
            const leaves = new Set(copies.map((copy) => dirname(dirname(copy))));
            if (leaves.size < 2) {
                continue;
            }
            const names = new Set(copies.map((copy) => basename(copy)));
            const [name] = names;
            const lowest = lowestCommonFolder([...leaves]) ?? specsRoot;
            const target =
                // Stryker disable next-line ConditionalExpression: one name is a first name
                names.size === 1 && name !== undefined
                    ? join(reservedFolderOf(lowest, role), name)
                    : null;
            copied.push({
                copies: copies.toSorted(),
                fingerprint,
                readers: (readers ??= [
                    ...moduleTestsOf(dirname(specsRoot)),
                    ...listFiles(
                        specsRoot,
                        (path) => SOURCE_FILE.test(path) || path.endsWith(SPEC_EXTENSION),
                    ),
                ]),
                rootDir,
                target,
            });
        }
    }
    return copied;
}

// hazard: a move or removal affects every physical child, including ignored entries.
function fullyVisible(path: string): boolean {
    if (basename(path).toLowerCase() === '.git') {
        return false;
    }
    const entry = lstatSync(path);
    if (!entry.isDirectory()) {
        return entry.isFile();
    }
    const visible = new Set(treeEntries(path).map(({ name }) => name));
    return readdirSync(path).every((name) => visible.has(name) && fullyVisible(join(path, name)));
}

function safeReader(file: string): boolean {
    const stat = lstatSync(file);
    return stat.isFile() && stat.nlink === 1;
}

// outside: supported TypeScript 12 peers do not all export ignoredPaths.
function visibleDestination(rootDir: string, copies: readonly string[], target: string): boolean {
    const git = (args: string[], input?: string) => spawnSync('git', args, { cwd: rootDir, input });
    if (git(['rev-parse', '--git-dir']).status !== 0) {
        return true;
    }
    const paths = new Set<string>();
    function visit(source: string, path: string): void {
        const folder = lstatSync(source).isDirectory();
        paths.add(folder ? `${path}/` : path);
        if (folder) {
            for (const name of readdirSync(source)) {
                visit(join(source, name), join(path, name));
            }
        }
    }
    for (const copy of copies) {
        visit(copy, relative(rootDir, target));
    }
    return git(['check-ignore', '--no-index', '-z', '--stdin'], [...paths].join('\0')).status === 1;
}

function placement({ copies, fingerprint, readers, rootDir }: CopiedGround, target: string) {
    // hazard: a linked specification can redirect a path rewrite outside the project.
    if (!readers.every(safeReader)) {
        return 'inspect';
    }
    const parent = lstatSync(dirname(target), { throwIfNoEntry: false });
    if ((parent && !parent.isDirectory()) || !copies.every(fullyVisible)) {
        return 'inspect';
    }
    if (!lstatSync(target, { throwIfNoEntry: false })) {
        return visibleDestination(rootDir, copies, target) ? 'free' : 'inspect';
    }
    if (!fullyVisible(target) || treeKind(target) === undefined) {
        return 'inspect';
    }
    return fingerprintOf(target) === fingerprint ? 'held' : 'different';
}

function copyAdvice(rootDir: string, group: CopiedGround): string {
    const { target } = group;
    if (target === null) {
        return 'give the copies the one name the entry should keep: they go by several, so `typescript fix` moves none';
    }
    const where = relative(rootDir, target);
    const state = placement(group, target);
    if (state === 'inspect') {
        return `inspect the copies and ${where} for ignored entries or links before moving anything`;
    }
    if (state === 'different') {
        return `keep one copy in ${where}, which holds another ${basename(target)}, so rename one of the two first`;
    }
    return `keep one copy in ${where}; \`typescript fix\` moves it there and rewrites every whole relative path that named a copy`;
}

/** `--fix` acts only when the copies share one name, the only name a fix could keep. */
export function checkNoDuplicateGround(rootDir: string): Spotted[] {
    return copiedGround(rootDir).flatMap((group) => {
        const advice = copyAdvice(rootDir, group);
        return group.copies
            .filter((copy) => copy !== group.target)
            .map((copy) => ({
                path: relative(rootDir, copy),
                line: 1,
                fix: advice,
                found: `the same ${isDir(copy) ? 'tree' : 'file'} as ${group.copies
                    .filter((other) => other !== copy)
                    .map((other) => relative(rootDir, other))
                    .join(', ')}`,
                rule: 'no-duplicate-ground',
            }));
    });
}

function repointReferrers(
    { readers }: CopiedGround,
    copies: readonly string[],
    target: string,
): void {
    const moves = copies.map((copy) => ({ copy, target }));
    repointFiles(readers, moves);
}

function keepOne(copies: readonly string[], target: string, held: boolean): void {
    const [first, ...others] = copies;
    // Stryker disable next-line ConditionalExpression,BlockStatement: a group always has a first copy
    if (first === undefined) {
        return;
    }
    if (!held) {
        mkdirSync(dirname(target), { recursive: true });
        moveKeepingHistory(first, target);
    }
    for (const copy of held ? copies : others) {
        rmSync(copy, { recursive: true });
    }
    for (const ground of new Set(copies.map((copy) => dirname(copy)))) {
        if (readdirSync(ground).length === 0) {
            rmSync(ground, { recursive: true });
        }
    }
}

/** An entry the target already holds byte for byte deletes every copy; one holding something else, or copies of several names, are the author's call and nothing moves. */
export function fixNoDuplicateGround(rootDir: string): string[] {
    const moved: string[] = [];
    for (const group of copiedGround(rootDir)) {
        const { copies, target } = group;
        if (target === null) {
            continue;
        }
        const state = placement(group, target);
        if (state === 'free' || state === 'held') {
            const leaves = copies.filter((copy) => copy !== target);
            repointReferrers(group, leaves, target);
            keepOne(leaves, target, state === 'held');
            moved.push(
                `${leaves.map((copy) => relative(rootDir, copy)).join(', ')} → ${relative(rootDir, target)}`,
            );
        }
    }
    return moved;
}
