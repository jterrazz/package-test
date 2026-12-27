import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { replaceTree } from '../replace-tree.js';

function recording() {
    const root = mkdtempSync(join(tmpdir(), 'replace-tree-'));
    onTestFinished(() => {
        rmSync(root, { recursive: true, force: true });
    });
    const target = join(root, 'tree');
    mkdirSync(target);
    const kept = join(target, 'last');
    writeFileSync(kept, 'kept');
    return { root, target, kept };
}

describe('replaceTree', () => {
    test('failed publication restores the previous tree and removes the scratch folder', () => {
        // Given - a recording to replace
        const { root, target, kept } = recording();

        // When - the staged tree disappears before it can be published
        const publish = () => {
            replaceTree(target, true, [], (next) => {
                expect(basename(dirname(next))).toMatch(/^\.record-/u);
                rmSync(next, { recursive: true });
            });
        };

        // Then - the detail of the error and the earlier contents survive
        expect(publish).toThrow('ENOENT');
        expect(readFileSync(kept, 'utf8')).toBe('kept');
        expect(readdirSync(root)).toStrictEqual(['tree']);
    });

    test('a failed write cannot displace the prior tree', () => {
        // Given - a writer with one file left to write
        const { root, target, kept } = recording();
        const error = new Error('incomplete output');

        // When - filling the staging folder fails
        const publish = () => {
            replaceTree(target, true, [], (next) => {
                writeFileSync(join(next, 'partial'), 'unpublished');
                throw error;
            });
        };

        // Then - the original survives and the partial result is cleaned up
        expect(publish).toThrow(error);
        expect(readFileSync(kept, 'utf8')).toBe('kept');
        expect(readdirSync(root)).toStrictEqual(['tree']);
    });

    test.each(['.git/HEAD', 'src/.git', 'node_modules/work/.GiT'])(
        'leaves a destination with %s alone before staging',
        (name) => {
            // Given - an invented repository marker, even in an ignored folder
            const { root, target } = recording();
            const file = join(target, name);
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, 'marker');

            // When - update mode would replace the containing tree
            const publish = () => {
                replaceTree(target, true, [], () => {});
            };

            // Then - keep the marker and give the operator a recovery path
            expect(publish).toThrow(
                [
                    `found: Refusing to replace ${target}`,
                    'why: A recording could overwrite Git metadata.',
                    'fix: Choose a separate folder without a .git file or directory.',
                    'read: docs/reference/assertions.md#resultdirectoryname-tree-snapshots-cli',
                ].join('\n'),
            );
            expect(readFileSync(file, 'utf8')).toBe('marker');
            expect(readdirSync(root)).toStrictEqual(['tree']);
        },
    );

    test('will not create a recording inside Git metadata', () => {
        // Given - a missing folder under an invented metadata path
        const { target } = recording();
        const into = join(target, '.git', 'objects');

        // When - the operation would create directories
        const publish = () => {
            replaceTree(into, false, [], () => {});
        };

        // Then - the parent remains untouched
        expect(publish).toThrow(`Refusing to replace ${into}`);
        expect(readdirSync(target)).toStrictEqual(['last']);
    });

    test.each([
        ['A/same', 'a/same'],
        ['A/one', 'a/two'],
    ])('refuses to publish a recording that folded %s and %s together', (first, second) => {
        // Given - the recording volume kept the first folder spelling for both files
        const { root, target, kept } = recording();
        const publish = () => {
            replaceTree(target, true, [first, second], (next) => {
                mkdirSync(join(next, 'A'));
                writeFileSync(join(next, first), 'one');
                writeFileSync(join(next, 'A', basename(second)), 'two');
            });
        };

        // Then - keep the prior tree even if both writes succeeded
        expect(publish).toThrow(
            [
                `found: Cannot record ${second}`,
                'why: The recording volume did not preserve the path exactly.',
                'fix: Use distinct path names the recording volume can keep.',
                'read: docs/reference/assertions.md#resultdirectoryname-tree-snapshots-cli',
            ].join('\n'),
        );
        expect(readFileSync(kept, 'utf8')).toBe('kept');
        expect(readdirSync(root)).toStrictEqual(['tree']);
    });

    test('an empty recording can replace earlier files', () => {
        // Given - an earlier non-empty recording
        const { root, target, kept } = recording();

        // When - the new recording has no files
        replaceTree(target, true, [], () => {});

        // Then - nothing leaks from the old tree
        expect(existsSync(kept)).toBe(false);
        expect(readdirSync(target)).toStrictEqual([]);
        expect(readdirSync(root)).toStrictEqual(['tree']);
    });
});
