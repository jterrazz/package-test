import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import disk from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test, vi } from 'vitest';

import { CaptureScope } from '../../tokens/capture-scope.js';
import { diffDirectories, DirectoryAccessor, entryName, walkDirectory } from '../directory.js';

function treeOf(files: Record<string, string>): string {
    const root = mkdtempSync(join(tmpdir(), 'directory-'));
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(join(root, path, '..'), { recursive: true });
        writeFileSync(join(root, path), content);
    }
    return root;
}

describe('directory', () => {
    test('walkDirectory — every file under the root by its path from it, sorted as text, the usual folders and the named ones left out, a missing root holding none', async () => {
        // Given - a tree of nested files beside folders a project keeps out, and a name asked to be ignored
        const root = treeOf({
            '.DS_Store': 'x',
            '.cache/x': 'x',
            '.git/HEAD': 'x',
            '.next/x': 'x',
            '.turbo/x': 'x',
            'a.txt': 'a',
            'a/b.txt': 'b',
            'a/deep/c.txt': 'c',
            'dist/out.js': 'x',
            'node_modules/pkg/index.js': 'x',
            'skip/me.txt': 'x',
        });

        // Then - the files kept, in text order, and none for a root that does not exist
        expect([
            await walkDirectory(root, { ignore: ['skip'] }),
            await new DirectoryAccessor(root, root).files(),
            await walkDirectory(join(root, 'missing')),
        ]).toStrictEqual([
            ['a.txt', 'a/b.txt', 'a/deep/c.txt'],
            ['a.txt', 'a/b.txt', 'a/deep/c.txt', 'skip/me.txt'],
            [],
        ]);
    });

    test('diffDirectories refuses a file or a missing folder in place of an empty directory', async () => {
        // Given - an empty output and a path to a file
        const empty = treeOf({});
        const parent = treeOf({ file: 'contents' });
        const file = join(parent, 'file');

        // Then - neither case proves equality
        await expect(new DirectoryAccessor(file, parent).files()).resolves.toStrictEqual([]);
        await expect(diffDirectories(file, empty)).rejects.toThrow(
            `Expected a directory at ${file}`,
        );
        await expect(diffDirectories(empty, file)).rejects.toThrow(
            `Expected a directory at ${file}`,
        );
        await expect(diffDirectories(empty, join(parent, 'absent'))).rejects.toThrow('ENOENT');
    });

    test('a listing preserves the spelling of a nonstandard Git path', async () => {
        // Given - a mixed case name beside a conventional marker in a separate folder
        const base = treeOf({ 'data/.GiT/id': 'value', 'project/.git/id': 'other' });
        const directory = new DirectoryAccessor(base, base);

        // Then - only the strict snapshot walk also excludes the mixed case path
        await expect(directory.files()).resolves.toStrictEqual(['data/.GiT/id']);
        await expect(walkDirectory(base, { required: true })).resolves.toStrictEqual([]);
    });

    test('only a loose listing can skip a directory that became unavailable', async () => {
        // Given - the root is still present but listing it now fails
        const base = treeOf({ entry: 'value' });
        const error = new Error('unavailable');
        const read = vi
            .spyOn(disk, 'readdir')
            .mockRejectedValueOnce(error)
            .mockRejectedValueOnce(error);
        try {
            // Then - do not let an incomplete directory prove equality
            await expect(new DirectoryAccessor(base, base).files()).resolves.toStrictEqual([]);
            await expect(diffDirectories(base, base)).rejects.toBe(error);
        } finally {
            read.mockRestore();
        }
    });

    test('file listings can follow a local link but snapshots reject it', async () => {
        // Given - a directory with a link to a sibling folder
        const base = treeOf({ 'folder/file': 'contents' });
        const link = join(base, 'alias');
        symlinkSync(join(base, 'folder'), link, 'dir');

        // When - a listing and a comparison use that directory
        const files = await new DirectoryAccessor(base, base).files();
        const comparison = diffDirectories(base, base);

        // Then - only the comparison requires an independent tree
        expect(files).toStrictEqual(['alias/file', 'folder/file']);
        await expect(comparison).rejects.toBeInstanceOf(Error);
        await expect(comparison).rejects.toThrow(
            [
                `found: Expected a regular file or directory at ${link}`,
                'why: A tree snapshot compares regular files under a real directory.',
                'fix: Choose a directory and replace symbolic links or special entries with regular files.',
                'read: docs/reference/assertions.md#resultdirectoryname-tree-snapshots-cli',
            ].join('\n'),
        );
    });

    test('a listing includes special entries while snapshots reject them', async () => {
        // Given - a command left a named pipe next to its regular output
        const base = treeOf({ file: 'contents' });
        const pipe = join(base, 'pipe');
        execFileSync('mkfifo', [pipe]);

        // Then - listing never reads the pipe and a snapshot never treats it as a file
        await expect(new DirectoryAccessor(base, base).files()).resolves.toStrictEqual([
            'file',
            'pipe',
        ]);
        await expect(diffDirectories(base, base)).rejects.toThrow(
            `Expected a regular file or directory at ${pipe}`,
        );
    });

    test('an invalid byte cannot impersonate the replacement character in a snapshot', () => {
        // Given - two distinct POSIX names with the same lossy decoding
        const invalid = Buffer.from([255]);
        const literal = Buffer.from('�');

        // Then - loose names keep their decoding and strict traversal rejects only the invalid one
        expect(entryName(invalid, false)).toBe('�');
        expect(entryName(literal, true)).toBe('�');
        expect(() => entryName(invalid)).toThrow('A snapshot entry has an invalid UTF-8 name');
    });

    test('opaque differences show the path and the mismatch without printing the bytes', async () => {
        // Given - NUL in otherwise valid UTF-8
        const before = treeOf({ blob: '\0a' });
        const after = treeOf({ blob: '\0b' });

        // When - the byte streams disagree
        const diff = await diffDirectories(before, after);

        // Then - the report identifies the file
        expect(diff.changed).toStrictEqual([
            { path: 'blob', expected: 'recorded bytes', actual: 'different bytes' },
        ]);
    });

    test('diffDirectories — the files only the actual tree holds, those only the expected holds, and those whose text differs, tokens read and captures shared', async () => {
        // Given - an expected tree with a token, a capture and a file the actual lacks, and an actual tree with a file more
        const expected = treeOf({
            'gone.txt': 'x',
            'id.txt': 'id {{uuid#id}}',
            'same.txt': 'v {{int}}',
            'text.txt': 'old',
        });
        const actual = treeOf({
            'id.txt': 'id 3f2504e0-4f89-41d3-9a0c-0305e82c3301',
            'new.txt': 'x',
            'same.txt': 'v 7',
            'text.txt': 'new',
        });
        const scope = new CaptureScope();

        // When - they are compared
        const diff = await diffDirectories(expected, actual, { scope });

        // Then - each difference, and the capture bound in the scope handed
        expect([diff, scope.get('id')]).toStrictEqual([
            {
                added: ['new.txt'],
                changed: [{ actual: 'new', expected: 'old', path: 'text.txt' }],
                removed: ['gone.txt'],
            },
            '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
        ]);
    });
});
