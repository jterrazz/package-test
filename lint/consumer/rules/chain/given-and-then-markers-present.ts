import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf } from '../../../kit/project/assertions.js';
import { child, childList, nodeEnd, walk } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import {
    findTestCallback,
    firstMarkerAt,
    hasMarker,
    hasMarkerAfter,
    isTestCallee,
    markerComments,
    narrationScope,
} from '../../../kit/project/test-calls.js';
import { consumerRows } from '../../catalogue/manifest.js';

const row = rowNamed(consumerRows, 'given-and-then-markers-present');

function outcomesEndBefore(callback: AstNode, boundary: number): boolean {
    let last = -1;
    walk(callback, (node) => {
        if (assertionOf(node)) {
            last = Math.max(last, nodeEnd(node));
        }
    });
    return last !== -1 && last <= boundary;
}

export const givenAndThenMarkersPresent = defineRule(
    {
        docs: row,
        messages: {
            empty: {
                found: 'the `// {{marker}} -` marker has no description',
                fix: 'name the condition, action or outcome a reader should understand',
            },
            givenAfterThen: {
                found: '`// Given -` written after `// Then -`',
                fix: 'move the Given marker above the setup it narrates, before the Then',
            },
            lateThen: {
                found: 'all assertions precede the `// Then -` marker',
                fix: 'keep setup preconditions with Given and put the outcome marker above the checks that prove it',
            },
            missing: {
                found: 'the test has no `// {{marker}} -` marker',
                fix: 'write `// {{marker}} - <a sentence about the subject>`; every test carries a Given, then a Then',
            },
        },
        read: readAt(row, CATALOGUE_CHAPTER),
        type: 'problem',
    },
    {
        createOnce(context: Context): Visitor {
            return {
                CallExpression(node: AstNode) {
                    if (!isTestCallee(child(node, 'callee'))) {
                        return;
                    }
                    const callback = findTestCallback(childList(node, 'arguments'), context);
                    if (callback === undefined) {
                        return;
                    }
                    const scope = narrationScope(node, callback);
                    const markers = markerComments(context.sourceCode.getCommentsInside(scope));
                    for (const { comment, marker } of markers) {
                        if (comment.value.trim() === `${marker} -`) {
                            context.report({ data: { marker }, messageId: 'empty', node: comment });
                        }
                    }
                    if (!hasMarker(markers, 'Given')) {
                        context.report({ data: { marker: 'Given' }, messageId: 'missing', node });
                    }
                    const outcome = firstMarkerAt(markers, 'Then');
                    if (outcome === -1) {
                        context.report({ data: { marker: 'Then' }, messageId: 'missing', node });
                    } else if (outcomesEndBefore(callback, outcome)) {
                        context.report({ messageId: 'lateThen', node });
                    }
                    if (hasMarkerAfter(markers, 'Given', 'Then')) {
                        context.report({ messageId: 'givenAfterThen', node });
                    }
                },
            };
        },
    },
);
