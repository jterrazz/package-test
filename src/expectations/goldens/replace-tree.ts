import { lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, normalize, resolve, sep } from 'node:path';

import { refusal } from '../../chain/refusals/refusal.js';
import { entryName, isGitMarker } from '../disk/directory.js';

// hazard: even ignored output disappears when its parent is replaced. Never follow links here.
function containsGit(root: string): boolean {
    return readdirSync(root, { encoding: 'buffer' }).some((entry) => {
        const name = entryName(entry);
        const child = join(root, name);
        return isGitMarker(name) || (lstatSync(child).isDirectory() && containsGit(child));
    });
}

// hazard: a case-insensitive volume can silently combine two folders of the output.
function checkNames(into: string, files: readonly string[]) {
    let written: Set<string> | undefined;
    for (const file of files) {
        written ??= new Set(readdirSync(into, { recursive: true, encoding: 'utf8' }));
        if (!written.has(normalize(file))) {
            throw new Error(
                refusal({
                    found: `Cannot record ${file}`,
                    why: 'The recording volume did not preserve the path exactly.',
                    fix: 'Use distinct path names the recording volume can keep.',
                    read: 'docs/reference/assertions.md#resultdirectoryname-tree-snapshots-cli',
                }),
            );
        }
    }
}

export function replaceTree(
    target: string,
    previous: boolean,
    files: readonly string[],
    write: (into: string) => void,
) {
    if (target.split(sep).some(isGitMarker) || (previous && containsGit(target))) {
        throw new Error(
            refusal({
                found: `Refusing to replace ${target}`,
                why: 'A recording could overwrite Git metadata.',
                fix: 'Choose a separate folder without a .git file or directory.',
                read: 'docs/reference/assertions.md#resultdirectoryname-tree-snapshots-cli',
            }),
        );
    }
    const parent = dirname(target);
    mkdirSync(parent, { recursive: true });
    const scratch = mkdtempSync(resolve(parent, '.record-'));
    const next = resolve(scratch, 'next');
    const old = resolve(scratch, 'previous');
    let displaced = false;
    try {
        mkdirSync(next);
        write(next);
        checkNames(next, files);
        if (previous) {
            renameSync(target, old);
            displaced = true;
        }
        renameSync(next, target);
        displaced = false;
    } finally {
        // hazard: if rollback itself fails, leave the last recording in scratch.
        if (displaced) {
            renameSync(old, target);
        }
        rmSync(scratch, { recursive: true });
    }
}
