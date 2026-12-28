import { execFileSync } from 'node:child_process';
import { existsSync, linkSync, lstatSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

import { packageWith } from '../../../__tests__/package-tree.fixtures.js';
import { checkNoDuplicateGround, fixNoDuplicateGround } from '../no-duplicate-ground.js';
import { contentsOf, initGit, linkedReader, reader } from './no-duplicate-ground.fixtures.js';

function foundIn(files: Record<string, string>): string[] {
    return checkNoDuplicateGround(packageWith(files)).map(
        ({ fix, found, line, path, rule }) => `${path}:${line} ${found} — ${fix} (${rule})`,
    );
}

describe('no-duplicate-ground', () => {
    test('the same entry in the ground of two leaves is to keep once, in the folder they share', () => {
        // Given - one app tree and one golden copied into two leaves
        const found = foundIn({
            'specs/api/orders/__expected__/a.json': '{}\n',
            'specs/api/orders/__fixtures__/app/x.txt': 'x\n',
            'specs/api/users/__expected__/a.json': '{}\n',
            'specs/api/users/__fixtures__/app/x.txt': 'x\n',
        });

        // Then - each copy is named, beside the other
        expect(found).toStrictEqual([
            'specs/api/orders/__expected__/a.json:1 the same file as specs/api/users/__expected__/a.json — keep one copy in specs/api/__expected__/a.json; `typescript fix` moves it there and rewrites every whole relative path that named a copy (no-duplicate-ground)',
            'specs/api/users/__expected__/a.json:1 the same file as specs/api/orders/__expected__/a.json — keep one copy in specs/api/__expected__/a.json; `typescript fix` moves it there and rewrites every whole relative path that named a copy (no-duplicate-ground)',
            'specs/api/orders/__fixtures__/app:1 the same tree as specs/api/users/__fixtures__/app — keep one copy in specs/api/__fixtures__/app; `typescript fix` moves it there and rewrites every whole relative path that named a copy (no-duplicate-ground)',
            'specs/api/users/__fixtures__/app:1 the same tree as specs/api/orders/__fixtures__/app — keep one copy in specs/api/__fixtures__/app; `typescript fix` moves it there and rewrites every whole relative path that named a copy (no-duplicate-ground)',
        ]);
    });

    test.each([
        [
            'their contents differ',
            { 'specs/a/__fixtures__/x.txt': '1\n', 'specs/b/__fixtures__/x.txt': '2\n' },
        ],
        [
            'their roles differ',
            { 'specs/a/__fixtures__/x.sql': '1\n', 'specs/b/__seeds__/x.sql': '1\n' },
        ],
        [
            'one leaf holds both',
            { 'specs/a/__fixtures__/x.txt': '1\n', 'specs/a/__fixtures__/y.txt': '1\n' },
        ],
        [
            'their trees name their files apart',
            { 'specs/a/__fixtures__/app/x.txt': '1\n', 'specs/b/__fixtures__/app/y.txt': '1\n' },
        ],
        [
            'one sits in the ground at the specs root',
            { 'specs/__fixtures__/x.txt': '1\n', 'specs/b/__fixtures__/x.txt': '1\n' },
        ],
        [
            'a folder of that name holds a test',
            { 'specs/a/__fixtures__/x.spec.ts': '1\n', 'specs/b/__fixtures__/x.spec.ts': '1\n' },
        ],
    ])('no copy is reported when %s', (_, files) => {
        // Given - entries alike in some way only
        // Then - nothing
        expect(foundIn(files)).toStrictEqual([]);
    });

    test('copies of several names, or a target holding another entry, are the author to settle', () => {
        // Given - copies named apart, and copies whose shared place holds something else
        const named = checkNoDuplicateGround(
            packageWith({
                'specs/a/__fixtures__/x.txt': '1\n',
                'specs/b/__fixtures__/y.txt': '1\n',
            }),
        );
        const taken = checkNoDuplicateGround(
            packageWith({
                'specs/api/__fixtures__/x.txt': 'other\n',
                'specs/api/a/__fixtures__/x.txt': '1\n',
                'specs/api/b/__fixtures__/x.txt': '1\n',
            }),
        );

        // Then - the advice names what to do by hand
        expect([named.map(({ fix }) => fix), taken.map(({ fix }) => fix)]).toStrictEqual([
            [
                'give the copies the one name the entry should keep: they go by several, so `typescript fix` moves none',
                'give the copies the one name the entry should keep: they go by several, so `typescript fix` moves none',
            ],
            [
                'keep one copy in specs/api/__fixtures__/x.txt, which holds another x.txt, so rename one of the two first',
                'keep one copy in specs/api/__fixtures__/x.txt, which holds another x.txt, so rename one of the two first',
            ],
        ]);
    });

    test('the fix keeps one copy where its readers share, repoints them, and deletes the copies a held entry already matches', () => {
        // Given - an app copied into two leaves, read by a spec, a document and a module test, beside a ground already there, and a golden whose shared place already holds it, beside another
        const root = packageWith({
            'specs/api/__expected__/a.json': '{}\n',
            'specs/api/__fixtures__/kept.txt': 'k\n',
            'specs/api/orders/__expected__/a.json': '{}\n',
            'specs/api/orders/__expected__/other.json': '[]\n',
            'specs/api/orders/__fixtures__/app/x.txt': 'x\n',
            'specs/api/orders/list.spec.ts': reader('./__fixtures__/app/'),
            'specs/api/orders/list.ts.bak': reader('./__fixtures__/app/'),
            'specs/api/orders/__setup__/reader.mts': reader('../__fixtures__/app/'),
            'specs/api/users/__expected__/a.json': '{}\n',
            'specs/api/users/__fixtures__/app/x.txt': 'x\n',
            'specs/api/users/list.spec.yaml':
                'description: lists\nfixture: ./__fixtures__/app/\nruns:\n    - command: echo\n      exit: 0\n',
            'src/orders.test.ts': "read('../specs/api/users/__fixtures__/app/x.txt');\n",
        });

        // When - the fixer runs
        const moved = fixNoDuplicateGround(join(root, 'specs'));

        // Then - one app under specs/api, every reader repointed, the golden copies gone and their grounds kept where they hold more
        expect([
            moved,
            readFileSync(join(root, 'specs/api/orders/list.spec.ts'), 'utf8'),
            readFileSync(join(root, 'specs/api/orders/list.ts.bak'), 'utf8'),
            readFileSync(join(root, 'specs/api/orders/__setup__/reader.mts'), 'utf8'),
            readFileSync(join(root, 'specs/api/users/list.spec.yaml'), 'utf8'),
            readFileSync(join(root, 'src/orders.test.ts'), 'utf8'),
            existsSync(join(root, 'specs/api/__fixtures__/app/x.txt')),
            existsSync(join(root, 'specs/api/users/__fixtures__')),
            existsSync(join(root, 'specs/api/orders/__expected__/a.json')),
            existsSync(join(root, 'specs/api/users/__expected__/a.json')),
            readFileSync(join(root, 'specs/api/__expected__/a.json'), 'utf8'),
            existsSync(join(root, 'specs/api/orders/__expected__/other.json')),
        ]).toStrictEqual([
            [
                'api/orders/__expected__/a.json, api/users/__expected__/a.json → api/__expected__/a.json',
                'api/orders/__fixtures__/app, api/users/__fixtures__/app → api/__fixtures__/app',
            ],
            reader('../__fixtures__/app/'),
            reader('./__fixtures__/app/'),
            reader('../../__fixtures__/app/'),
            'description: lists\nfixture: ../__fixtures__/app/\nruns:\n    - command: echo\n      exit: 0\n',
            "read('../specs/api/__fixtures__/app/x.txt');\n",
            true,
            false,
            false,
            false,
            '{}\n',
            true,
        ]);
    });

    test('names the held copy when it is the only peer', () => {
        // Given - the parent already has the same file
        const held = 'specs/api/__expected__/x';
        const leaf = 'specs/api/a/__expected__/x';
        const root = packageWith({ [held]: 'value', [leaf]: 'value' });
        const original = lstatSync(join(root, held)).ino;

        // Then - only the leaf needs action and it points to the surviving peer
        expect(checkNoDuplicateGround(root)).toMatchObject([
            { path: leaf, found: `the same file as ${held}` },
        ]);
        expect(fixNoDuplicateGround(root)).toStrictEqual([`${leaf} → ${held}`]);
        expect(existsSync(join(root, leaf))).toBe(false);
        expect(readFileSync(join(root, held), 'utf8')).toBe('value');
        expect(lstatSync(join(root, held)).ino).toBe(original);
    });

    test.each(['a', 'b', 'shared'])(
        'keeps ignored data in the %s fixture before changing readers',
        (where) => {
            // Given - two copies in the Git view and private data in one physical tree
            const a = 'specs/api/a/__fixtures__/app';
            const b = 'specs/api/b/__fixtures__/app';
            const shared = 'specs/api/__fixtures__/app';
            const local = `${where === 'a' ? a : where === 'b' ? b : shared}/nested/extra.local`;
            const spec = 'specs/api/a/list.spec.ts';
            const source = reader('./__fixtures__/app/');
            const root = packageWith({
                '.gitignore': `/${local}\n`,
                [spec]: source,
                [`${a}/index`]: 'same',
                [`${b}/index`]: 'same',
                [local]: 'unique',
            });
            initGit(root);

            // Then - still diagnose the visible copies, but never move hidden files or edit readers
            const reports = checkNoDuplicateGround(root);
            expect(reports.map(({ path }) => path)).toStrictEqual([a, b]);
            expect(fixNoDuplicateGround(root)).toStrictEqual([]);
            expect(contentsOf(root, spec, `${a}/index`, `${b}/index`, local)).toStrictEqual([
                source,
                'same',
                'same',
                'unique',
            ]);
            expect(existsSync(join(root, shared, 'index'))).toBe(false);
            expect(reports[0]?.fix).toContain('inspect');
        },
    );

    test('leaves a linked destination directory alone', () => {
        // Given - the shared folder points to another part of the temporary project
        const light = 'specs/api/a/__fixtures__/entry';
        const other = 'specs/api/b/__fixtures__/entry';
        const root = packageWith({ [light]: 'same', [other]: 'same', 'outside/keep': 'only' });
        symlinkSync(join(root, 'outside'), join(root, 'specs/api/__fixtures__'), 'dir');

        // Then - no file is written through that link and both sources survive
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
        expect(existsSync(join(root, 'outside/entry'))).toBe(false);
        expect(contentsOf(root, light, other)).toStrictEqual(['same', 'same']);
    });

    test.each(['same', 'only'])(
        'does not replace an ignored file at the shared path (%s)',
        (contents) => {
            // Given - the move destination looks empty in the Git view
            const held = 'specs/api/__expected__/x';
            const a = 'specs/api/a/__expected__/x';
            const b = 'specs/api/b/__expected__/x';
            const root = packageWith({
                '.gitignore': `/${held}\n`,
                [a]: 'same',
                [b]: 'same',
                [held]: contents,
            });
            initGit(root);

            // Then - the file which was never part of the comparison survives
            expect(fixNoDuplicateGround(root)).toStrictEqual([]);
            expect(contentsOf(root, a, b, held)).toStrictEqual(['same', 'same', contents]);
        },
    );

    test('leaves a dangling destination alone', () => {
        // Given - a missing target behind an existing link
        const a = 'specs/api/a/__expected__/x';
        const b = 'specs/api/b/__expected__/x';
        const root = packageWith({
            [a]: 'same',
            [b]: 'same',
            'specs/api/__expected__/other': 'only',
        });
        const held = join(root, 'specs/api/__expected__/x');
        symlinkSync('absent', held);

        // Then - the link survives and the source copies remain
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
        expect(lstatSync(held).isSymbolicLink()).toBe(true);
        expect(contentsOf(root, a, b)).toStrictEqual(['same', 'same']);
    });

    test('skips a linked child instead of comparing the tree it names', () => {
        // Given - the contents reached through the link match a regular folder
        const a = 'specs/api/a/__fixtures__/app';
        const b = 'specs/api/b/__fixtures__/app';
        const root = packageWith({
            [`${a}/index`]: 'entry',
            [`${b}/index`]: 'entry',
            [`${a}/page/value`]: 'same',
            'outside/value': 'same',
        });
        symlinkSync(join(root, 'outside'), join(root, b, 'page'), 'dir');

        // Then - links and directories cannot become interchangeable
        expect(checkNoDuplicateGround(root)).toStrictEqual([]);
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
        expect(readFileSync(join(root, b, 'page/value'), 'utf8')).toBe('same');
    });

    test('consolidates visible copies in a project tracked by Git', () => {
        // Given - both trees contain only files considered by the checker
        const a = 'specs/api/a/__fixtures__/app';
        const b = 'specs/api/b/__fixtures__/app';
        const shared = 'specs/api/__fixtures__/app';
        const root = packageWith({ [`${a}/index`]: 'same', [`${b}/index`]: 'same' });
        initGit(root);
        execFileSync('git', ['add', '--', a, b], { cwd: root });

        // Then - the new entry replaces both sources
        expect(fixNoDuplicateGround(root)).toStrictEqual([`${a}, ${b} → ${shared}`]);
        expect([a, b].map((file) => existsSync(join(root, file)))).toStrictEqual([false, false]);
        expect(readFileSync(join(root, shared, 'index'), 'utf8')).toBe('same');
        const files = execFileSync('git', ['ls-files', '--', a, shared], { cwd: root });
        expect(String(files).trim()).toBe(`${shared}/index`);
    });

    test('an alias of a ground folder is not another physical copy', () => {
        // Given - one entire source folder is reached through a link
        const base = 'specs/a/__fixtures__';
        const root = packageWith({
            'specs/a/spec': 'reader',
            'outside/x': 'same',
            'specs/b/__fixtures__/x': 'same',
        });
        symlinkSync(join(root, 'outside'), join(root, base), 'dir');

        // Then - do not let an alias relocate the original
        expect(checkNoDuplicateGround(root)).toStrictEqual([]);
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
        expect(readFileSync(join(root, 'outside/x'), 'utf8')).toBe('same');
    });

    test('two trees containing links cannot form a group from their partial listings', () => {
        // Given - the same files precede a symbolic link on both sides
        const a = 'specs/a/__fixtures__/app';
        const b = 'specs/b/__fixtures__/app';
        const root = packageWith({ [`${a}/index`]: 'same', [`${b}/index`]: 'same' });
        for (const dir of [a, b]) {
            symlinkSync('index', join(root, dir, 'link'));
        }

        // Then - neither a link nor a skipped link proves identical trees
        expect(checkNoDuplicateGround(root)).toStrictEqual([]);
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
    });

    test.each(['.GiT', 'app/.GiT'])('leaves %s in place outside a checkout', (marker) => {
        // Given - the author embedded matching repository markers in the fixtures
        const a = `specs/a/__fixtures__/${marker}`;
        const b = `specs/b/__fixtures__/${marker}`;
        const root = packageWith({ [a]: 'marker', [b]: 'marker' });

        // Then - the fixer leaves both markers alone
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
        expect(contentsOf(root, a, b)).toStrictEqual(['marker', 'marker']);
    });

    test.each([symlinkSync, linkSync])('keeps linked readers (%#)', (link) => {
        // Given - the link names a file outside the specs tree
        const { root, a, b, regular, source } = linkedReader();
        link(join(root, 'outside'), join(root, 'specs/b/linked.mts'));

        // Then - all four files retain their original bytes
        expect(checkNoDuplicateGround(root)[0]?.fix).toContain('inspect the copies');
        const moves = fixNoDuplicateGround(root);
        expect(contentsOf(root, regular, 'outside')).toStrictEqual([source, source]);
        expect(moves).toStrictEqual([]);
        expect(contentsOf(root, a, b)).toStrictEqual(['same', 'same']);
        expect(existsSync(join(root, 'specs/__fixtures__/app'))).toBe(false);
    });

    test.each(['app/', 'app/dist/index'])('keeps ignored %s', (suffix) => {
        // Given - the new destination would be ignored by Git
        const a = 'specs/a/__fixtures__/app/dist/index';
        const b = 'specs/b/__fixtures__/app/dist/index';
        const root = packageWith({
            [a]: 'data',
            [b]: 'data',
            '.gitignore': `/specs/__fixtures__/${suffix}\n`,
        });
        initGit(root);

        // Then - keep both visible copies
        expect(checkNoDuplicateGround(root)[0]?.fix).toContain('inspect');
        expect(fixNoDuplicateGround(root)).toStrictEqual([]);
        expect(contentsOf(root, a, b)).toStrictEqual(['data', 'data']);
    });

    test('three copies each name the other two, a held copy alike is only to delete, and the fix leaves what it may not settle', () => {
        // Given - three copies, two whose shared place holds the same entry, and two groups the fix must leave
        const three = checkNoDuplicateGround(
            packageWith({
                'specs/a/__fixtures__/x.txt': '1\n',
                'specs/b/__fixtures__/x.txt': '1\n',
                'specs/c/__fixtures__/x.txt': '1\n',
            }),
        );
        const held = checkNoDuplicateGround(
            packageWith({
                'specs/api/__fixtures__/x.txt': '1\n',
                'specs/api/a/__fixtures__/x.txt': '1\n',
                'specs/api/b/__fixtures__/x.txt': '1\n',
            }),
        );
        const unsettled = [
            fixNoDuplicateGround(
                packageWith({
                    'specs/a/__fixtures__/x.txt': '1\n',
                    'specs/b/__fixtures__/y.txt': '1\n',
                }),
            ),
            fixNoDuplicateGround(
                packageWith({
                    'specs/api/__fixtures__/x.txt': 'other\n',
                    'specs/api/a/__fixtures__/x.txt': '1\n',
                    'specs/api/b/__fixtures__/x.txt': '1\n',
                }),
            ),
        ];

        // Then - the others listed, the plain advice for a held copy, and no move
        expect([three[0]?.found, held[0]?.fix, unsettled]).toStrictEqual([
            'the same file as specs/b/__fixtures__/x.txt, specs/c/__fixtures__/x.txt',
            'keep one copy in specs/api/__fixtures__/x.txt; `typescript fix` moves it there and rewrites every whole relative path that named a copy',
            [[], []],
        ]);
    });
});
