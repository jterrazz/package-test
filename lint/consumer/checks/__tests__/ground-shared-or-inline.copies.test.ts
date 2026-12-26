import { readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test, vi } from 'vitest';

import { packageWith } from '../../../__tests__/package-tree.fixtures.js';
import { copySourceIn, sourcesBySize } from '../ground-shared-or-inline.copies.js';

describe('ground-shared-or-inline.copies', () => {
    test('each byte length holds exactly its source paths in tree order', () => {
        // Given - two five-byte sources, a shorter source and a golden of the same size
        const root = packageWith({
            'docs/drink.md': 'latte',
            'docs/place.md': 'café',
            'docs/short.md': 'x',
            'specs/api/__expected__/drink.md': 'latte',
        });
        const docs = join(root, 'docs');
        const fiveBytes = readdirSync(docs)
            .filter((name) => name !== 'short.md')
            .map((name) => join(docs, name));

        // When - a checker lists candidate sources
        const sources = sourcesBySize(root);

        // Then - only the files of the requested byte size are candidates, in encounter order
        expect(sources.get(5)).toStrictEqual(fiveBytes);
        expect(sources.get(1)).toStrictEqual([join(docs, 'short.md')]);
    });

    test('an unreadable source cannot vouch for a copy at either lookup step', () => {
        // Given - a missing link and an ordinary file with the same bytes as the golden
        const root = packageWith({
            'docs/page.md': '# Page\n',
            'specs/api/__expected__/page.md': '# Page\n',
        });
        const source = join(root, 'docs/page.md');
        const golden = join(root, 'specs/api/__expected__/page.md');
        symlinkSync('absent.md', join(root, 'docs/missing.md'));

        // When - the source disappears after its size was recorded
        const sourceCopiedBy = copySourceIn(root);
        const first = sourceCopiedBy(golden);
        rmSync(source);

        // Then - a missing size and a failed byte comparison are both harmless
        expect([first, sourceCopiedBy(golden)]).toStrictEqual([source, undefined]);
    });

    test("names a file of the repository that holds exactly the golden's bytes, and none when the bytes differ in a character or in length", async () => {
        // Given - a golden, a source holding the same bytes, a file of the same length with one character changed, and a longer file
        const root = packageWith({
            'docs/same.md': '# Page\n',
            'docs/shorter.md': '# Pag\n',
            'docs/typo.md': '# Pagf\n',
            'specs/api/__expected__/other.md': 'a size no source has\n',
            'specs/api/__expected__/page.md': '# Page\n',
        });
        const golden = join(root, 'specs/api/__expected__/page.md');
        using listed = vi.spyOn(await import('../../../kit/project/tree.js'), 'listFiles');

        // When - a check starts, there may be no golden to compare
        const sourceCopiedBy = copySourceIn(root);
        expect(listed).not.toHaveBeenCalled();

        // Then - only the identical file is named, and the golden itself is not its own copy
        expect([
            sourceCopiedBy(golden),
            sourceCopiedBy(join(root, 'docs/typo.md')),
            sourceCopiedBy(join(root, 'specs/api/__expected__/other.md')),
        ]).toStrictEqual([join(root, 'docs/same.md'), undefined, undefined]);
        expect(listed).toHaveBeenCalledOnce();

        // Then - a new check sees both sizes change
        writeFileSync(join(root, 'docs/same.md'), 'changed\n');
        writeFileSync(join(root, 'docs/shorter.md'), '# Page\n');
        expect(copySourceIn(root)(golden)).toBe(join(root, 'docs/shorter.md'));
    });
});
