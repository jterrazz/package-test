import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf, isExistenceCheck } from '../../../kit/project/assertions.js';
import type { Assertion } from '../../../kit/project/assertions.js';
import {
    child,
    childList,
    memberPropertyName,
    propertyKeyName,
    stringValue,
    walk,
} from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { isTestRole } from '../../../kit/project/role.js';
import { findTestCallback, isTestCallee } from '../../../kit/project/test-calls.js';
import { consumerRows } from '../../catalogue/manifest.js';

const MIN_STATUS = 100;
const MAX_STATUS = 599;

const EQUALITY_MATCHERS = new Set(['toBe', 'toEqual', 'toStrictEqual']);

function isStatusLiteral(node: AstNode | undefined): boolean {
    // Stryker disable next-line ConditionalExpression: a value that is no number is no integer either
    if (node?.type !== 'Literal' || typeof node.value !== 'number') {
        return false;
    }
    const { value } = node;
    return Number.isInteger(value) && value >= MIN_STATUS && value <= MAX_STATUS;
}

// invariant: the numeric gate keeps container-status strings (`expect(neo.status).toBe('running')`) out.
function isStatusProbe(assertion: Assertion, call: AstNode): boolean {
    const [expected, value] = childList(call, 'arguments');
    if (assertion.matcher === 'toHaveProperty') {
        return stringValue(expected) === 'status' && isStatusLiteral(value);
    }
    const equality = EQUALITY_MATCHERS.has(assertion.matcher);
    if (
        equality &&
        memberPropertyName(assertion.subject) === 'status' &&
        isStatusLiteral(expected)
    ) {
        return true;
    }
    if (!equality && assertion.matcher !== 'toMatchObject') {
        return false;
    }
    const [field, other] = childList(expected, 'properties');
    return (
        field !== undefined &&
        other === undefined &&
        propertyKeyName(field) === 'status' &&
        isStatusLiteral(child(field, 'value'))
    );
}

const row = rowNamed(consumerRows, 'no-status-only-test');

export const noStatusOnlyTest = defineRule(
    {
        docs: row,
        messages: {
            statusOnlyProbe: {
                found: 'the test checks the HTTP status without checking the response content or its effect',
                fix: 'compare the whole response, ``expect(result.response).toMatch(`HTTP/1.1 ...`)`` (`TEST_UPDATE=1` fills an empty one), and keep the status probe beside it only if the status is the point',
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

                    let status = false;
                    let value = false;
                    walk(callback, (inner) => {
                        const assertion = assertionOf(inner);
                        if (assertion === undefined || isExistenceCheck(assertion, inner)) {
                            return;
                        }
                        if (isStatusProbe(assertion, inner)) {
                            status = true;
                        } else {
                            value = true;
                        }
                    });

                    if (status && !value) {
                        context.report({ messageId: 'statusOnlyProbe', node });
                    }
                },
            };
        },
    },
);
