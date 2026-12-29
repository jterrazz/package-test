import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf } from '../../../kit/project/assertions.js';
import { childList, memberPath } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { isTestRole } from '../../../kit/project/role.js';
import { consumerRows } from '../../catalogue/manifest.js';

const row = rowNamed(consumerRows, 'no-self-comparison');
const COMPARISONS = new Set(['toBe', 'toEqual', 'toStrictEqual', 'toMatchObject', 'toMatch']);

export const noSelfComparison = defineRule(
    {
        docs: row,
        messages: {
            sameValue: {
                found: 'the assertion compares `{{path}}` with itself',
                fix: 'give the expected value independently, or save the earlier observation before changing it',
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
                    const assertion = assertionOf(node);
                    if (
                        !assertion ||
                        !COMPARISONS.has(assertion.matcher) ||
                        assertion.modifiers.length > 0
                    ) {
                        return;
                    }
                    const path = memberPath(assertion.subject);
                    // invariant: separate calls can read different states even when they take no arguments.
                    if (path === undefined || path.includes('()')) {
                        return;
                    }
                    const [expected] = childList(node, 'arguments');
                    if (memberPath(expected) === path) {
                        context.report({ messageId: 'sameValue', data: { path }, node });
                    }
                },
            };
        },
    },
);
