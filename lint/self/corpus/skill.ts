import { lstatSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

import { exportedNames, namesOf } from '../../kit/project/exported-names.js';

/** Past it, the skill is restating a page. */
export const SKILL_MAX_LINES = 120;

// invariant: `toMatch` included: the golden rides on it.
const VITEST = [
    'afterAll',
    'afterEach',
    'beforeAll',
    'beforeEach',
    'describe',
    'expect',
    'it',
    'test',
    'toMatch',
    'vi',
];

const SAMPLE_IMPORT = /import\s+\{(?<names>[^}]*)\}\s+from\s+'(?<from>@jterrazz\/test[^']*)'/gu;
const PROSE_CALL = /`(?<name>_*[A-Za-z$][\w$]*)[(<.]/gu;
const PAGE_REFERENCE =
    /\]\((?<link>[^)#\n]+\.md)(?:#[^)\n]*)?\)|(?<!`)`(?<citation>(?:node_modules\/)?@jterrazz\/test\/(?<page>docs\/[^`#\n]+\.md))(?:#[^`\n]*)?`(?!`)/gu;

// invariant: stop at a link or a parent segment before looking up anything beyond the package.
function isPage(root: string, parts: string[]): boolean {
    let current = root;
    return parts.every((part, index) => {
        if (!/^[\w-][\w.-]*$/u.test(part)) {
            return false;
        }
        current = resolve(current, part);
        const entry = lstatSync(current, { throwIfNoEntry: false });
        return index === parts.length - 1
            ? entry?.isFile() === true
            : entry?.isDirectory() === true;
    });
}

function* proseLines(skill: string): Generator<string> {
    let fence = '';
    for (const line of skill.split('\n')) {
        const marker = /^\s*(?<marker>`{3,}|~{3,})/u.exec(line)?.groups?.marker;
        if (fence) {
            if (marker?.startsWith(fence) === true && line.trim() === marker) {
                fence = '';
            }
            continue;
        }
        if (marker !== undefined) {
            fence = marker;
            continue;
        }
        yield line.replaceAll(/``.*?``/gu, '');
    }
}

function missingPages(skill: string, skillPath: string, root: string): string[] {
    const missing: string[] = [];
    for (const line of proseLines(skill)) {
        for (const match of line.matchAll(PAGE_REFERENCE)) {
            const { link, citation, page } = match.groups ?? {};
            if (link !== undefined) {
                const path = relative(root, resolve(dirname(skillPath), link));
                if (!isPage(root, path.split(sep))) {
                    missing.push(link);
                }
            } else if (
                citation !== undefined &&
                page !== undefined &&
                !isPage(root, page.split('/'))
            ) {
                missing.push(citation);
            }
        }
    }
    return missing;
}

export type SkillFindings = {
    missingPages: string[];
    unknownImports: string[];
    unknownCalls: string[];
};

/** The skill can only cite what exists: a symbol an entry publishes or vitest provides, and a page on disk. */
export function skillFindings(skillPath: string, root: string): SkillFindings {
    const skill = readFileSync(skillPath, 'utf8');
    const published: Record<string, Set<string>> = {
        '@jterrazz/test': exportedNames(resolve(root, 'src/index.ts')),
        '@jterrazz/test/services': exportedNames(resolve(root, 'src/index.services.ts')),
        '@jterrazz/test/stubs': exportedNames(resolve(root, 'src/index.stubs.ts')),
        '@jterrazz/test/vitest': exportedNames(resolve(root, 'src/index.vitest.ts')),
    };
    const known = new Set(VITEST);
    for (const names of Object.values(published)) {
        for (const name of names) {
            known.add(name);
        }
    }
    const unknownImports: string[] = [];
    for (const match of skill.matchAll(SAMPLE_IMPORT)) {
        const from = match.groups?.from ?? '';
        for (const name of namesOf(match.groups?.names ?? '')) {
            if (published[from]?.has(name) !== true) {
                unknownImports.push(`${name} from ${from}`);
            }
        }
    }
    return {
        missingPages: missingPages(skill, skillPath, root),
        unknownCalls: [...skill.matchAll(PROSE_CALL)]
            .map((match) => match.groups?.name ?? '')
            .filter((name) => !known.has(name)),
        unknownImports,
    };
}
