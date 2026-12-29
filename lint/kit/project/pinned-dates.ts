import {
    child,
    childList,
    identifierName,
    memberPath,
    nodeEnd,
    nodeStart,
    unwrapped,
    walk,
} from './ast.js';
import type { AstNode } from './ast.js';

const PINNING_CALLS = new Set(['clock.at', 'clock.run']);

type Span = readonly [number, number];

function isDateReading(node: AstNode): boolean {
    return node.type === 'NewExpression' || memberPath(child(node, 'callee')) === 'Date.now';
}

function isPinning(statement: AstNode): boolean {
    // Stryker disable ConditionalExpression,LogicalOperator: only a declaration has a `kind`, and it is text
    return (
        statement.type === 'VariableDeclaration' &&
        typeof statement.kind === 'string' &&
        // Stryker restore ConditionalExpression,LogicalOperator
        statement.kind.endsWith('using') &&
        childList(statement, 'declarations').some((declarator) => {
            const init = child(declarator, 'init');
            // Stryker disable next-line OptionalChaining: a `using` always has a value
            const call = init?.type === 'AwaitExpression' ? child(init, 'argument') : init;

            const instant = unwrapped(childList(call, 'arguments')[0]);
            return (
                // Stryker disable next-line ConditionalExpression,OptionalChaining: only a call has a callee to read
                call?.type === 'CallExpression' &&
                PINNING_CALLS.has(memberPath(child(call, 'callee')) ?? '') &&
                instant !== undefined &&
                identifierName(instant) !== 'undefined' &&
                instant.operator !== 'void'
            );
        })
    );
}

function pinnedSpans(body: AstNode): Span[] {
    // Stryker disable next-line ArrayDeclaration: an entry that is no span holds no offset
    const spans: Span[] = [];
    walk(body, (inner) => {
        // Stryker disable next-line ConditionalExpression,BlockStatement: only a block lists statements under `body`
        if (inner.type !== 'BlockStatement') {
            return;
        }
        for (const statement of childList(inner, 'body').filter((one) => isPinning(one))) {
            spans.push([nodeEnd(statement), nodeEnd(inner)]);
        }
    });

    return spans;
}

/** Both rules pass only samples. A scoped clock fixes Date until the block closes. */
export function pinnedDatesIn(callback: AstNode): (sample: AstNode) => boolean {
    const pinned = pinnedSpans(callback);
    return (sample) => {
        const at = nodeStart(sample);
        return (
            isDateReading(sample) &&
            // Stryker disable next-line EqualityOperator: a reading never starts where a statement or a block ends
            pinned.some(([start, end]) => at >= start && at < end)
        );
    };
}
