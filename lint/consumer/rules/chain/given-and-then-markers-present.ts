import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { child, childList } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import {
    findTestCallback,
    hasMarker,
    hasMarkerAfter,
    isTestCallee,
    markerComments,
    narrationScope,
} from '../../../kit/project/test-calls.js';
import { consumerRows } from '../../catalogue/manifest.js';

const row = rowNamed(consumerRows, 'given-and-then-markers-present');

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
                    const callback = findTestCallback(childList(node, 'arguments'));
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
                    if (!hasMarker(markers, 'Then')) {
                        context.report({ data: { marker: 'Then' }, messageId: 'missing', node });
                    }
                    if (hasMarkerAfter(markers, 'Given', 'Then')) {
                        context.report({ messageId: 'givenAfterThen', node });
                    }
                },
            };
        },
    },
);
