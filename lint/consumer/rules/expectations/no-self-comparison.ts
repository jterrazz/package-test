import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf } from '../../../kit/project/assertions.js';
import {
    child,
    childList,
    identifierName,
    memberPropertyName,
    nodeEnd,
    nodeStart,
    stringValue,
    unwrapped,
} from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { isTestRole } from '../../../kit/project/role.js';
import { consumerRows } from '../../catalogue/manifest.js';

const row = rowNamed(consumerRows, 'no-self-comparison');
const COMPARISONS = new Set(['toBe', 'toEqual', 'toStrictEqual', 'toMatchObject', 'toMatch']);

// invariant: a call or a dynamic key can read a different value on each evaluation.
function reference(node: AstNode | undefined): string | undefined {
    const read = unwrapped(node);
    if (read?.type === 'ChainExpression') {
        return reference(child(read, 'expression'));
    }
    if (read?.type !== 'MemberExpression') {
        return identifierName(read);
    }

    const owner = reference(child(read, 'object'));
    const field = unwrapped(child(read, 'property'));
    const key =
        typeof field?.value === 'number'
            ? String(field.value)
            : (memberPropertyName(read) ?? stringValue(field));

    // invariant: a single key containing a dot stays distinct from two successive fields.
    return owner === undefined || key === undefined
        ? undefined
        : `${owner}[${JSON.stringify(key)}]`;
}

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
                    const actual = reference(assertion.subject);
                    const [expected] = childList(node, 'arguments');
                    if (actual !== undefined && reference(expected) === actual) {
                        const path = context.sourceCode.text.slice(
                            nodeStart(assertion.subject),
                            nodeEnd(assertion.subject),
                        );
                        context.report({ messageId: 'sameValue', data: { path }, node });
                    }
                },
            };
        },
    },
);
