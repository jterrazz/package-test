import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf, isExpectCall } from '../../../kit/project/assertions.js';
import { child, childList, isSampledValue, walk } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { pinnedDatesIn } from '../../../kit/project/pinned-dates.js';
import { isTestRole } from '../../../kit/project/role.js';
import { findTestCallback, isTestCallee } from '../../../kit/project/test-calls.js';
import { consumerRows } from '../../catalogue/manifest.js';

const STRUCTURAL_MATCHERS = new Set(['toEqual', 'toMatch', 'toMatchObject', 'toStrictEqual']);

function sampledUnder(node: AstNode | undefined): AstNode[] {
    // Stryker disable next-line ConditionalExpression: an argument is always a node
    if (node === undefined) {
        return [];
    }
    const found: AstNode[] = [];
    walk(node, (inner) => {
        if (isSampledValue(inner)) {
            found.push(inner);
        }
    });
    return found;
}

const row = rowNamed(consumerRows, 'no-sampled-value-in-expectation');

/** Check direct comparisons and structural expectations. The clock rule checks the rest of the callback. */
export const noSampledValueInExpectation = defineRule(
    {
        docs: row,
        messages: {
            sampledOracle: {
                found: 'a sampled value under `expect`',
                fix: 'use a fixed expectation, a scoped `using _ = clock.at(iso)` for the date or a token such as `match.uuid` for a generated identifier',
            },
        },
        read: readAt(row, CATALOGUE_CHAPTER),
        type: 'problem',
    },
    {
        createOnce(context: Context): Visitor {
            return {
                before: () => isTestRole(identityOf(context).role),
                CallExpression(node: AstNode) {
                    if (!isTestCallee(child(node, 'callee'))) {
                        return;
                    }
                    const callback = findTestCallback(childList(node, 'arguments'), context);
                    if (callback === undefined) {
                        return;
                    }
                    const isPinned = pinnedDatesIn(callback);
                    const report = (found: AstNode[]): void => {
                        for (const sample of found) {
                            if (!isPinned(sample)) {
                                context.report({ messageId: 'sampledOracle', node: sample });
                            }
                        }
                    };
                    walk(callback, (inner) => {
                        if (isExpectCall(inner)) {
                            report(childList(inner, 'arguments').filter(isSampledValue));
                            return;
                        }
                        const assertion = assertionOf(inner);
                        if (assertion === undefined) {
                            return;
                        }
                        const args = childList(inner, 'arguments');
                        report(
                            STRUCTURAL_MATCHERS.has(assertion.matcher)
                                ? args.flatMap((argument) => sampledUnder(argument))
                                : args.filter(isSampledValue),
                        );
                    });
                },
            };
        },
    },
);
