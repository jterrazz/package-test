import type { Fix, Fixer, FixFn } from '@oxlint/plugins';

import {
    child,
    childList,
    identifierName,
    nodeEnd,
    nodeStart,
    stringValue,
} from '../../../kit/project/ast.js';
import type { AstNode } from '../../../kit/project/ast.js';
import {
    calleeOf,
    firstArgumentOf,
    groupBodyOf,
    isDescribeCallee,
    isGroup,
    isTestCallee,
} from '../../../kit/project/test-calls.js';

// invariant: `<LocaleNote />`, `locale-note` and `LocaleNote` spell one subject: only letters and digits count, whatever their case.
function spelling(title: string): string {
    // Stryker disable next-line MethodExpression: both sides of a comparison fold the same way, upper or lower
    return title.replaceAll(/[^\p{L}\d]/gu, '').toLowerCase();
}

/** What the file is about: the title its `describe` takes, its own base name, and the pages or routes its chains reach: a website spec's `/articles/:id` is what it is about as much as its folder's name. */
export interface FileSubject {
    readonly base: string;
    readonly named: string;
    readonly reached?: readonly string[];
}

// invariant: a group titled with the file's subject, with the file's own base name, or with a page or a route the file reaches, in any spelling: its title adds nothing a test should carry.
export function restatesSubject(
    title: string,
    { base, named, reached = [] }: FileSubject,
): boolean {
    return [named, base, ...reached].some((said) => spelling(title) === spelling(said));
}

function literalTitleOf(statement: AstNode): AstNode | undefined {
    const its = firstArgumentOf(statement);
    const written = its?.type === 'Literal' || its?.type === 'TemplateLiteral';
    return isTestCallee(calleeOf(statement)) && written ? its : undefined;
}

/** The tests of a group, `undefined` when it holds anything but tests titled by a literal: a merge keeps each test's own title and moves nothing else. */
export function flattenedGroup(source: string, group: AstNode): string | undefined {
    const body = groupBodyOf(group);
    if (body === undefined) {
        return undefined;
    }
    const titles = childList(body, 'body').map((statement) => literalTitleOf(statement));

    return titles.some((its) => its === undefined)
        ? undefined
        : source.slice(nodeStart(body) + 1, nodeEnd(body) - 1);
}

function titlesOf(statement: AstNode): (string | undefined)[] {
    const body = isDescribeCallee(calleeOf(statement)) ? groupBodyOf(statement) : undefined;
    const tests = body === undefined ? [statement] : childList(body, 'body');

    return tests.map((test) => stringValue(literalTitleOf(test)));
}

// invariant: two tests of one title stay two groups: a merge never makes a failure's name ambiguous.
function collides(members: ReadonlySet<AstNode>): boolean {
    const titles = [...members].flatMap((statement) => titlesOf(statement));

    return new Set(titles).size !== titles.length;
}

// invariant: the statements between the members stay at module scope above the one describe; `undefined` when a group cannot flatten.
function mergedText(
    source: string,
    statements: AstNode[],
    members: Set<AstNode>,
    subject: FileSubject,
): string | undefined {
    if (collides(members)) {
        return undefined;
    }
    const inRun = statements.filter(
        (statement) =>
            nodeStart(statement) >= nodeStart([...members][0]) &&
            nodeEnd(statement) <= nodeEnd([...members].at(-1)),
    );
    let hoisted = '';
    let grouped = '';
    let previous: number | undefined;
    for (const statement of inRun) {
        const lead = previous === undefined ? '' : source.slice(previous, nodeStart(statement));
        previous = nodeEnd(statement);
        const own = source.slice(nodeStart(statement), nodeEnd(statement));
        if (!members.has(statement)) {
            hoisted += `${lead.trimStart()}${own}\n`;
        } else if (isDescribeCallee(calleeOf(statement))) {
            const flattened = flattenedGroup(source, statement);
            if (flattened === undefined) {
                return undefined;
            }
            grouped += `${lead}${flattened.trim()}`;
        } else {
            grouped += `${lead}${own}`;
        }
    }
    const beforeDescribe = hoisted === '' ? '' : `${hoisted}\n`;
    return `${beforeDescribe}describe('${subject.named}', () => {\n${grouped.trim()}\n});`;
}

const RUNNERS: ReadonlySet<string> = new Set(['bun:test', 'vitest']);

function importDescribe(fixer: Fixer, statements: AstNode[]): Fix | undefined {
    const runner = statements.find(
        (statement) =>
            // Stryker disable next-line ConditionalExpression: only an import names a runner as its source
            statement.type === 'ImportDeclaration' &&
            RUNNERS.has(stringValue(child(statement, 'source')) ?? ''),
    );
    const specifiers = childList(runner, 'specifiers');
    // invariant: a file that imports no runner holds `test` as a global, and `describe` is the global beside it: an import written here would take a file of `bun test` its globals away.
    if (
        runner === undefined ||
        specifiers.some((specifier) => identifierName(child(specifier, 'imported')) === 'describe')
    ) {
        return undefined;
    }
    const [first] = specifiers;
    if (first?.type === 'ImportSpecifier') {
        return fixer.insertTextBeforeRange([nodeStart(first), nodeStart(first)], 'describe, ');
    }
    const [top] = statements;
    const source = stringValue(child(runner, 'source'));
    // Stryker disable next-line ConditionalExpression: a file with a test to wrap has a first statement
    return top === undefined
        ? undefined
        : fixer.insertTextBeforeRange(
              [nodeStart(top), nodeStart(top)],
              `import { describe } from '${String(source)}';\n`,
          );
}

export function mergeFix(
    source: string,
    statements: AstNode[],
    members: AstNode[],
    subject: FileSubject,
): FixFn | undefined {
    const text = mergedText(source, statements, new Set(members), subject);
    const [first] = members;
    const last = members.at(-1);
    // Stryker disable next-line ConditionalExpression: a merge always has a first and a last member
    if (text === undefined || first === undefined || last === undefined) {
        return undefined;
    }
    const described = members.some((statement) => isGroup(statement));
    return (fixer) => {
        const edits = [
            described ? undefined : importDescribe(fixer, statements),
            fixer.replaceTextRange([nodeStart(first), nodeEnd(last)], text),
        ];
        // Stryker disable next-line MethodExpression,ConditionalExpression: the fixer skips an edit that is not there
        return edits.filter((edit) => edit !== undefined);
    };
}
