import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf, isExistenceCheck } from '../../../kit/project/assertions.js';
import { child, childList, walk } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { isTestRole } from '../../../kit/project/role.js';
import { findTestCallback, isTestCallee } from '../../../kit/project/test-calls.js';
import { consumerRows } from '../../catalogue/manifest.js';

const row = rowNamed(consumerRows, 'no-existence-only-assertion');

/** Fires only when it is the whole proof: beside a real assertion it is a precondition. */
export const noExistenceOnlyAssertion = defineRule(
    {
        docs: row,
        messages: {
            existenceOnly: {
                found: 'the test checks only that a value exists or a call happened',
                fix: 'assert the value itself: `toBe`/`toStrictEqual`, the whole result with `toMatch`, or the rows',
            },
        },
        read: readAt(row, CATALOGUE_CHAPTER),
        type: 'suggestion',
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
                    let existence = false;
                    let value = false;
                    walk(callback, (inner) => {
                        const assertion = assertionOf(inner);
                        if (assertion === undefined) {
                            return;
                        }
                        if (isExistenceCheck(assertion, inner)) {
                            existence = true;
                        } else {
                            value = true;
                        }
                    });
                    if (existence && !value) {
                        context.report({ messageId: 'existenceOnly', node });
                    }
                },
            };
        },
    },
);
