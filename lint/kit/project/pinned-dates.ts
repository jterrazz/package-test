import {
    child,
    childList,
    identifierName,
    isNode,
    memberPath,
    nodeEnd,
    nodeStart,
    unwrapped,
    walk,
} from './ast.js';
import type { AstNode } from './ast.js';

type Span = readonly [number, number];

function isDateReading(node: AstNode): boolean {
    return node.type === 'NewExpression' || memberPath(child(node, 'callee')) === 'Date.now';
}

// invariant: a spread can be empty. Only a written first element supplies a start.
function hasStart(argument: AstNode | undefined): boolean {
    const instant = unwrapped(argument);
    if (instant?.type === 'SpreadElement') {
        const tuple = unwrapped(child(instant, 'argument'));
        // invariant: filtering the nodes first would move a later value into an empty slot.
        const slots = tuple?.elements;
        const first: unknown = Array.isArray(slots) && slots[0];
        return isNode(first) && hasStart(first);
    }

    return (
        instant !== undefined &&
        identifierName(instant) !== 'undefined' &&
        instant.operator !== 'void'
    );
}

function isPinning(statement: AstNode): boolean {
    // Stryker disable ConditionalExpression,LogicalOperator: only a declaration has a `kind`, and it is text
    return (
        statement.type === 'VariableDeclaration' &&
        typeof statement.kind === 'string' &&
        // Stryker restore ConditionalExpression,LogicalOperator
        statement.kind.endsWith('using') &&
        childList(statement, 'declarations').some((declarator) => {
            const init = unwrapped(child(declarator, 'init'));
            // Stryker disable next-line OptionalChaining: a `using` always has a value
            const value = init?.type === 'AwaitExpression' ? child(init, 'argument') : init;
            const call = unwrapped(value);
            const factory = memberPath(child(call, 'callee'));
            return (
                // Stryker disable next-line OptionalChaining: a `using` always has a value
                call?.type === 'CallExpression' &&
                (factory === 'clock.at' || factory === 'clock.run') &&
                hasStart(childList(call, 'arguments')[0])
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
