import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { child, childList, identifierName, isNode, walk } from '../../kit/project/ast.js';
import type { AstNode } from '../../kit/project/ast.js';
import { parsedModule } from '../../kit/project/module-parser.js';

export const ROOT = resolve(import.meta.dirname, '../../..');

export function optionsOf(rules: Readonly<Record<string, unknown>>): Map<string, unknown[]> {
    return new Map(
        Object.entries(rules).map(([id, setting]) => [
            id,
            Array.isArray(setting) ? setting.slice(1) : [],
        ]),
    );
}

export function corpusOf(rule: string, lintSpecs: string): string[] {
    const fixtures = join(lintSpecs, rule, '__fixtures__');
    let entries: string[];
    try {
        entries = readdirSync(fixtures, { recursive: true }).map(String);
    } catch {
        return [];
    }
    return entries
        .filter((entry) => /\.(?:[cm]?[jt]sx?)$/u.test(entry))
        .map((entry) => join(fixtures, entry))
        .toSorted();
}

export function ruleSources(): string[] {
    return readdirSync(join(ROOT, 'lint/consumer/rules'), { recursive: true })
        .map(String)
        .filter((entry) => entry.endsWith('.ts') && !entry.endsWith('.test.ts'))
        .map((entry) => join(ROOT, 'lint/consumer/rules', entry))
        .toSorted();
}

function memberName(node: AstNode): string | undefined {
    return identifierName(child(node, 'key'));
}

function assignedUnder(node: AstNode): string[] {
    const names: string[] = [];
    walk(node, (write) => {
        const name = identifierName(child(write, 'left'));
        if (write.type === 'AssignmentExpression' && name !== undefined) {
            names.push(name);
        }
    });
    return names;
}

/** Each `let` its body declares that neither `before` nor the `Program` handler assigns. */
export function unresetState(source: string): string[] {
    const program: unknown = parsedModule(source, readFileSync(source, 'utf8')).program;
    if (!isNode(program)) {
        return [`${source}: does not parse`];
    }
    const unreset: string[] = [];
    walk(program, (node) => {
        const body = child(child(node, 'value'), 'body');
        if (node.type !== 'Property' || memberName(node) !== 'createOnce' || body === undefined) {
            return;
        }
        const kept = childList(body, 'body')
            .filter((statement) => statement.type === 'VariableDeclaration')
            .filter((statement) => statement.kind === 'let')
            .flatMap((statement) => childList(statement, 'declarations'))
            .map((declarator) => identifierName(child(declarator, 'id')) ?? '');
        const assigned = new Set<string>();
        walk(body, (inner) => {
            const hook = inner.type === 'Property' ? memberName(inner) : undefined;
            if (hook === 'before' || hook === 'Program') {
                for (const name of assignedUnder(inner)) {
                    assigned.add(name);
                }
            }
        });
        unreset.push(...kept.filter((name) => !assigned.has(name)));
    });
    return unreset.map((name) => `${source.slice(ROOT.length + 1)}: ${name}`);
}
