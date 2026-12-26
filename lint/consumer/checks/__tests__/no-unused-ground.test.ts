import { writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { describe, expect, test, vi } from 'vitest';

import { packageWith } from '../../../__tests__/package-tree.fixtures.js';
import { checkNoUnusedGround } from '../no-unused-ground.js';

const DEAD = {
    'specs/api/__fixtures__/app/index.txt': 'app\n',
    'specs/api/__fixtures__/dead.json': '{}\n',
};

const deadInPool = (root: string): string[] =>
    ['dead.json', 'self', 'vouched.json'].map(
        (name) =>
            `${root}__fixtures__/${name}: the pool entry ${name}, which no spec under specs names — delete ${name}, or name it from the specs that share it`,
    );

const hole = (path: string): string => `\`${path.replace('#', ['$', '{x}'].join(''))}\``;

const DEAD_FOUND = [
    'specs/api/__fixtures__/dead.json: __fixtures__/dead.json, which no test of api names — delete __fixtures__/dead.json, or name it from the test that stands on it',
];

function findingsIn(files: Record<string, string>, under = ''): string[] {
    const root = packageWith(files);
    return checkNoUnusedGround(join(root, under)).map(
        ({ fix, found, line, path, rule }) =>
            `${path}: ${found} — ${fix}${line === 1 && rule === 'no-unused-ground' ? '' : ' (misfiled)'}`,
    );
}

describe('checkNoUnusedGround', () => {
    test('a path inside a fixture still names it under a relative checker root', () => {
        // Given - the reader names a child of app, leaving its sibling unused
        const root = packageWith({
            ...DEAD,
            'specs/api/users.spec.ts': "file('./__fixtures__/app/index.txt');",
        });

        // Then - containment resolves the reader and the fixture against the same base
        const unused = checkNoUnusedGround(relative(process.cwd(), root));
        expect(unused.map(({ path }) => path)).toStrictEqual(['specs/api/__fixtures__/dead.json']);
    });

    test('only paths inside ground entries need a containment check', async () => {
        // Given - a command and an unrelated filename beside two fixture entries
        const root = packageWith({
            ...DEAD,
            'specs/api/users.spec.ts':
                "run('node ./__fixtures__/app/index.txt'); file('note.txt');",
        });
        using within = vi.spyOn(await import('../../../kit/project/tree.js'), 'isWithin');

        // When - each word resolves from the spec and from the project root
        const unused = checkNoUnusedGround(root);

        // Then - only the two paths into app need checking, irrespective of the other entries
        expect(unused.map(({ path }) => path)).toStrictEqual(['specs/api/__fixtures__/dead.json']);
        expect(within).toHaveBeenCalledTimes(2);
        expect(within.mock.calls.every(([entry]) => basename(entry) === 'app')).toBe(true);
    });

    test('a domain and its pools read each module once and notice an edit on the next pass', async () => {
        // Given - the same tests stand on local ground and share two pools
        const files = Object.fromEntries(
            Array.from({ length: 20 }, (_, i) => [
                `specs/api/case-${String(i)}.test.ts`,
                "file('../__fixtures__/used.txt'); file('../__seeds__/used.sql');",
            ]),
        );
        const root = packageWith({
            ...files,
            'specs/__fixtures__/used.txt': '',
            'specs/__seeds__/used.sql': '',
            'specs/api/__expected__/answer.txt': '',
        });
        using parsed = vi.spyOn(
            await import('../../../kit/project/module-parser.js'),
            'parseProgram',
        );
        using listed = vi.spyOn(await import('../../../kit/project/tree.js'), 'listReaders');

        // When - a test starts naming the only unused file
        const first = checkNoUnusedGround(root);
        writeFileSync(join(root, 'specs/api/case-0.test.ts'), "file('./__expected__/answer.txt');");
        const second = checkNoUnusedGround(root);

        // Then - each pass parses the twenty files once and keeps only its own findings
        expect(first.map(({ path }) => path)).toStrictEqual(['specs/api/__expected__/answer.txt']);
        expect(second).toStrictEqual([]);
        expect(parsed).toHaveBeenCalledTimes(40);
        expect(listed).toHaveBeenCalledTimes(2);
    });

    test('a module test names its own file while a nearby note cannot vouch for a fixture', () => {
        // Given - a test outside specs and an unrelated plain text file beside it
        const files = {
            'src/api/__tests__/__fixtures__/used.txt': '',
            'src/api/__tests__/__fixtures__/dead.txt': '',
            'src/api/__tests__/one.test.ts': "file('./__fixtures__/used.txt');",
            'src/api/__tests__/notes.txt': "file('./__fixtures__/dead.txt');",
        };

        // Then - only the test counts, with its path relative to the test folder
        expect(findingsIn(files, 'specs')).toStrictEqual([
            '../src/api/__tests__/__fixtures__/dead.txt: __fixtures__/dead.txt, which no test of __tests__ names — delete __fixtures__/dead.txt, or name it from the test that stands on it',
        ]);
    });

    test.each([
        ['a fixture call', "api.fixture(directory('./__fixtures__/app/'));\n"],
        ['a path inside the entry', "const command = 'node ./__fixtures__/app/index.txt';\n"],
        [
            'a path from the project root',
            "const command = 'node specs/api/__fixtures__/app/index.txt';\n",
        ],
        ['a template without a hole', 'const app = `./__fixtures__/app`;\n'],
    ])('an entry named by %s is used, and its unnamed neighbour is not', (_, spec) => {
        // Given - a domain whose test names the app folder one way, beside a file nothing names
        // Then - only the file is dead
        expect(findingsIn({ ...DEAD, 'specs/api/users.spec.ts': spec })).toStrictEqual(DEAD_FOUND);
    });

    test.each([
        [
            'a spec document',
            'specs/api/users.spec.yaml',
            'description: reads the app\nfixture: ./__fixtures__/app/\nruns:\n    - command: echo\n      exit: 0\n',
        ],
        [
            'a module beside the tests',
            'specs/api/app.ts',
            "export const app = './__fixtures__/app';\n",
        ],
        [
            'a test the parser refuses',
            'specs/api/users.spec.ts',
            "const app = './__fixtures__/app'; const = ;\n",
        ],
        [
            'a test whose template text holds a quote',
            'specs/api/users.spec.ts',
            ['const q = `$', "{x}'`; const app = './__fixtures__/app';\n"].join(''),
        ],
    ])('an entry named by %s is used', (_, path, text) => {
        // Given - the app folder named from that file, a test standing beside it
        const files = {
            ...DEAD,
            'specs/api/other.spec.ts': "it('runs', () => {});\n",
            [path]: text,
        };

        // Then - only the file is dead
        expect(findingsIn(files)).toStrictEqual(DEAD_FOUND);
    });

    test('a template with a hole uses every entry its fixed ends match, in its folder alone', () => {
        // Given - fixtures and a seed read by name through templates, one of which fixes neither end
        const found = findingsIn({
            'specs/api/__fixtures__/a.json': '{}\n',
            'specs/api/__fixtures__/b.txt': '\n',
            'specs/api/__fixtures__/log-1.txt': '\n',
            'specs/api/__fixtures__/user-1.txt': '\n',
            'specs/api/__seeds__/c.json': '{}\n',
            'specs/api/users.spec.ts': `${['./__fixtures__/#.json', './__fixtures__/user-#', './__fixtures__/log-#.txt/lines', './__fixtures__/#', '#'].map(hole).join(';\n')};\n`,
        });

        // Then - the text file the user template misses and the seed are named by none
        expect(found).toStrictEqual([
            'specs/api/__fixtures__/b.txt: __fixtures__/b.txt, which no test of api names — delete __fixtures__/b.txt, or name it from the test that stands on it',
            'specs/api/__seeds__/c.json: __seeds__/c.json, which no test of api names — delete __seeds__/c.json, or name it from the test that stands on it',
        ]);
    });

    test('a literal that spells an entry name names nothing, nor a document quoting it outside its fixture', () => {
        // Given - a test spelling the dead file's name bare, and a document quoting its path in a stream
        const document =
            'description: prints\nfixture: ./__fixtures__/app/\nruns:\n    - command: echo\n      exit: 0\n      stdout: ./__fixtures__/dead.json\n';

        // Then - it is still dead
        expect(findingsIn({ ...DEAD, 'specs/api/users.spec.yaml': document })).toStrictEqual(
            DEAD_FOUND,
        );
        expect(
            findingsIn({
                ...DEAD,
                'specs/api/users.spec.ts':
                    "api.fixture(directory('./__fixtures__/app/')); log('dead.json');\n",
            }),
        ).toStrictEqual(DEAD_FOUND);
    });

    test('a domain holding ground and no test is named as a whole', () => {
        // Given - a domain with fixtures and seeds and no test
        const found = findingsIn({
            'specs/api/__fixtures__/a.json': '{}\n',
            'specs/api/__seeds__/b.sql': '\n',
        });

        // Then - the folder is named once, with what it holds
        expect(found).toStrictEqual([
            'specs/api: a domain folder holding __fixtures__, __seeds__ and no test or document — write the test that stands on __fixtures__, __seeds__, or delete the folder',
        ]);
    });

    test('the specs root, its setup and its pool are no domain, and a folder holding a test is no ground', () => {
        // Given - ground-named folders where no domain is (the specs root's, read by a spec) and a __fixtures__ folder holding a test
        const found = findingsIn({
            'specs/__fixtures__/a.json': '{}\n',
            'specs/__setup__/__fixtures__/b.json': '{}\n',
            'specs/api/__fixtures__/c.spec.ts': "it('runs', () => {});\n",
            'specs/api/users.spec.ts': "it('runs', () => { file('../__fixtures__/a.json'); });\n",
        });

        // Then - nothing is judged dead there
        expect(found).toStrictEqual([]);
    });

    test('a pool entry no spec outside the pool names is dead', () => {
        // Given - a pool entry a spec names, one only a pool file names, and one nothing names
        const files = {
            'specs/__fixtures__/app/index.txt': 'app\n',
            'specs/__fixtures__/dead.json': '{}\n',
            'specs/__fixtures__/self/x.spec.ts': "file('../vouched.json');\n",
            'specs/__fixtures__/vouched.json': '{}\n',
            'specs/api/users.spec.ts': "api.fixture(directory('../__fixtures__/app/'));\n",
        };

        // Then - the two unnamed by the specs are dead, named from the checked root
        expect([findingsIn(files), findingsIn(files, 'specs')]).toStrictEqual([
            deadInPool('specs/'),
            deadInPool(''),
        ]);
    });

    test("a dead pool entry is named once, as the pool's, never again as the specs root's ground", () => {
        // Given - a pool holding one entry a spec names and one nothing names
        const found = findingsIn({
            'specs/__expected__/dead.json': '{}\n',
            'specs/__expected__/read.json': '{}\n',
            'specs/api/users.spec.ts':
                "it('runs', () => { file('../__expected__/read.json'); });\n",
        });

        // Then - the one finding the pool owes
        expect(found).toStrictEqual([
            'specs/__expected__/dead.json: the pool entry dead.json, which no spec under specs names — delete dead.json, or name it from the specs that share it',
        ]);
    });
});
