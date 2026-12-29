import type { Comment, Context, ESTree } from '@oxlint/plugins';

import {
    chainRootName,
    child,
    childList,
    identifierName,
    isNode,
    memberPropertyName,
    nodeStart,
    stringValue,
} from './ast.js';
import type { AstNode } from './ast.js';

const TEST_IDENTIFIERS = new Set(['it', 'test']);

/** Handles `test.only(...)`, `test.concurrent(...)` and the call-returning `test.skipIf(cond)(...)` / `test.each(...)(...)`. */
export function isTestCallee(callee: AstNode | undefined): boolean {
    return (TEST_IDENTIFIERS as ReadonlySet<unknown>).has(chainRootName(callee));
}

export function testCalleeHasModifier(callee: AstNode | undefined, modifier: string): boolean {
    if (callee === undefined) {
        return false;
    }
    return (
        memberPropertyName(callee) === modifier ||
        testCalleeHasModifier(child(callee, 'object') ?? child(callee, 'callee'), modifier)
    );
}

/** A table can introduce the case before its title. Other tests narrate only the callback. */
export function narrationScope(test: AstNode, callback: AstNode): AstNode {
    const inline = childList(test, 'arguments').includes(callback);
    return inline && testCalleeHasModifier(child(test, 'callee'), 'each') ? test : callback;
}

function isFunction(node: AstNode): boolean {
    return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression';
}

function isReference(argument: AstNode): argument is AstNode & ESTree.IdentifierReference {
    return argument.type === 'Identifier';
}

// invariant: the reference at registration decides which body runs, including inside a nested suite.
// Imports, calls and mutable bindings have no single local body the rule can read.
function localCallback(
    context: Context,
    argument: ESTree.IdentifierReference,
): AstNode | undefined {
    const scope = context.sourceCode.getScope(argument);
    const reference = scope.references.find((entry) => entry.identifier === argument);
    const binding = reference?.resolved;
    if (binding === null || binding === undefined) {
        return undefined;
    }
    const definition = binding.defs.find(({ node }) => node.type !== 'TSDeclareFunction');
    const declaration = definition?.node;
    if (!isNode(declaration)) {
        return undefined;
    }
    if (definition?.type === 'FunctionName') {
        return binding.references.some((use) => use.isWrite()) ? undefined : declaration;
    }
    return constantCallback(declaration);
}

function constantCallback(declaration: AstNode): AstNode | undefined {
    if (child(declaration, 'parent')?.kind !== 'const') {
        return undefined;
    }
    const value = child(declaration, 'init');
    return value !== undefined && isFunction(value) ? value : undefined;
}

export function findTestCallback(args: AstNode[], context?: Context): AstNode | undefined {
    for (const [index, arg] of args.entries()) {
        if (isReference(arg) && context !== undefined && index > 0) {
            const local = localCallback(context, arg);
            if (local !== undefined) {
                return local;
            }
        } else if (isFunction(arg)) {
            return arg;
        }
    }
    return undefined;
}

export function testName(callNode: AstNode): string | undefined {
    const args = childList(callNode, 'arguments');
    return stringValue(args[0]);
}

export const MARKERS = ['Given', 'When', 'Then'] as const;

export type Marker = (typeof MARKERS)[number];

export function markerOf(comment: Comment): Marker | undefined {
    const text = comment.value.trimStart();
    return MARKERS.find((marker) => text.startsWith(`${marker} -`));
}

export type MarkerComment = { comment: Comment; marker: Marker; start: number };

/** A comment whose offset this oxlint build does not expose keeps its place with `start: -1`: presence is still readable, and a dropped marker would read as one never written. */
export function markerComments(comments: Comment[]): MarkerComment[] {
    const found: MarkerComment[] = [];
    for (const comment of comments) {
        const marker = markerOf(comment);
        if (marker !== undefined) {
            found.push({ comment, marker, start: nodeStart(comment) });
        }
    }
    return found.toSorted((a, b) => a.start - b.start);
}

export function hasMarker(markers: MarkerComment[], marker: Marker): boolean {
    return markers.some((found) => found.marker === marker);
}

export function firstMarkerAt(markers: MarkerComment[], marker: Marker): number {
    const found = markers.find((entry) => entry.marker === marker && entry.start >= 0);
    return found?.start ?? -1;
}

export function hasMarkerAfter(markers: MarkerComment[], marker: Marker, earlier: Marker): boolean {
    const boundary = firstMarkerAt(markers, earlier);
    return (
        boundary >= 0 && markers.some((entry) => entry.marker === marker && entry.start > boundary)
    );
}

export function isDescribeCallee(callee: AstNode | undefined): boolean {
    return chainRootName(callee) === 'describe';
}

export function calleeOf(statement: AstNode): AstNode | undefined {
    const expression = child(statement, 'expression');
    return expression?.type === 'CallExpression' ? child(expression, 'callee') : undefined;
}

export function firstArgumentOf(statement: AstNode): AstNode | undefined {
    return childList(child(statement, 'expression'), 'arguments')[0];
}

export function groupBodyOf(group: AstNode): AstNode | undefined {
    if (identifierName(calleeOf(group)) !== 'describe') {
        return undefined;
    }
    const run = childList(child(group, 'expression'), 'arguments')[1];
    const body = child(run, 'body');
    return body?.type === 'BlockStatement' ? body : undefined;
}

export function escapedFor(title: AstNode, text: string): string {
    const delimiter = title.type === 'TemplateLiteral' ? '`' : String(title.raw).charAt(0);
    const escaped = text.replaceAll('\\', String.raw`\\`).replaceAll(delimiter, `\\${delimiter}`);
    return delimiter === '`' ? escaped.replaceAll('${', '\\${') : escaped;
}

export function isGroup(statement: AstNode): boolean {
    return isDescribeCallee(calleeOf(statement));
}

export function isTest(statement: AstNode): boolean {
    return isTestCallee(calleeOf(statement));
}
