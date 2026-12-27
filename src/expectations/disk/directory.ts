import { isUtf8 } from 'node:buffer';
import { lstatSync, readFileSync, statSync } from 'node:fs';
import files from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

import { refusal } from '../../chain/refusals/refusal.js';
import { CaptureScope } from '../tokens/capture-scope.js';
import { textEquals } from '../tokens/structural.js';

export const isGitMarker = (name: string) => name.toLowerCase() === '.git';

const DEFAULT_IGNORES = ['.git', '.DS_Store', 'node_modules', '.next', 'dist', '.turbo', '.cache'];

export type DirectoryDiff = {
    added: string[];
    changed: { path: string; expected: string; actual: string }[];
    removed: string[];
};

function invalidEntry(found: string) {
    return new Error(
        refusal({
            found,
            why: 'A tree snapshot compares regular files under a real directory.',
            fix: 'Choose a directory and replace symbolic links or special entries with regular files.',
            read: 'docs/reference/assertions.md#resultdirectoryname-tree-snapshots-cli',
        }),
    );
}

export function entryName(name: Buffer, required = true): string {
    if (required && !isUtf8(name)) {
        throw invalidEntry('A snapshot entry has an invalid UTF-8 name');
    }
    return name.toString();
}

export function treeText(bytes: Buffer) {
    return isUtf8(bytes) && !bytes.includes(0) ? bytes.toString('utf8') : null;
}

export async function walkDirectory(
    root: string,
    options: { ignore?: string[]; required?: boolean } = {},
): Promise<string[]> {
    // Stryker disable next-line ArrayDeclaration: no tree holds an entry named by the text a mutant writes
    const ignores = new Set([...DEFAULT_IGNORES, ...(options.ignore ?? [])]);
    const { required = false } = options;
    const out: string[] = [];

    async function walk(current: string): Promise<void> {
        let entries: Buffer[];
        try {
            entries = await files.readdir(current, { encoding: 'buffer' });
        } catch (error) {
            if (required) {
                throw error;
            }
            return;
        }
        for (const name of entries) {
            const entry = entryName(name, required);
            if (ignores.has(entry) || (required && isGitMarker(entry))) {
                continue;
            }
            const abs = resolve(current, entry);
            const kind = required ? lstatSync(abs) : statSync(abs);
            if (kind.isDirectory()) {
                await walk(abs);
            } else if (!required || kind.isFile()) {
                out.push(relative(root, abs).split(sep).join('/'));
            } else {
                throw invalidEntry(`Expected a regular file or directory at ${abs}`);
            }
        }
    }

    if (required && !lstatSync(root).isDirectory()) {
        throw invalidEntry(`Expected a directory at ${root}`);
    }
    await walk(root);
    out.sort();
    return out;
}

/** Fixture contents honour the `{{token}}` grammar (`no-unknown-token`); captures recorded in sorted-path order. */
export async function diffDirectories(
    expectedRoot: string,
    actualRoot: string,
    options: { ignore?: string[]; scope?: CaptureScope } = {},
): Promise<DirectoryDiff> {
    const listing = { ...options, required: true };
    const expectedFiles = await walkDirectory(expectedRoot, listing);
    const actualFiles = await walkDirectory(actualRoot, listing);
    const expectedSet = new Set(expectedFiles);
    const actualSet = new Set(actualFiles);
    const scope = options.scope ?? new CaptureScope();

    const added = actualFiles.filter((f) => !expectedSet.has(f));
    const removed = expectedFiles.filter((f) => !actualSet.has(f));
    const changed: DirectoryDiff['changed'] = [];

    for (const file of expectedFiles) {
        if (!actualSet.has(file)) {
            continue;
        }
        const before = readFileSync(resolve(expectedRoot, file));
        const after = readFileSync(resolve(actualRoot, file));
        const expected = treeText(before);
        const actual = treeText(after);
        if (expected === null || actual === null) {
            if (!before.equals(after)) {
                changed.push({ path: file, expected: 'recorded bytes', actual: 'different bytes' });
            }
        } else if (!textEquals(expected, actual, scope)) {
            changed.push({ actual, expected, path: file });
        }
    }

    return { added, changed, removed };
}

/** Read-only accessor for a directory a spec action produced. */
export class DirectoryAccessor {
    /** @internal */
    readonly captures: CaptureScope;
    /** Absolute path of the directory under assertion. @internal */
    readonly root: string;
    /** @internal */
    readonly testDir: string;

    constructor(absPath: string, testDir: string, captures?: CaptureScope) {
        this.root = absPath;
        this.testDir = testDir;
        this.captures = captures ?? new CaptureScope();
    }

    /** List all files (recursively) under the directory, sorted. */
    async files(options: { ignore?: string[] } = {}): Promise<string[]> {
        return await walkDirectory(this.root, options);
    }
}
