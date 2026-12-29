import { defineRule, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { assertionOf, isExpectCall } from '../../../kit/project/assertions.js';
import { child, childList, isSampledValue, memberPath, walk } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { isTestRole } from '../../../kit/project/role.js';
import { findTestCallback, isTestCallee } from '../../../kit/project/test-calls.js';
import { consumerRows } from '../../catalogue/manifest.js';

const STRUCTURAL_MATCHERS = new Set(['toEqual', 'toMatch', 'toMatchObject', 'toStrictEqual']);

const PINS = new Set(['clock.advance', 'clock.at']);

function pinsTheClock(scope: AstNode): boolean {
    let pinned = false;
    walk(scope, (inner) => {
        // Stryker disable next-line ConditionalExpression,BlockStatement: only a call has a callee
        if (inner.type !== 'CallExpression') {
            return;
        }
        const path = memberPath(child(inner, 'callee'));
        // Stryker disable next-line ConditionalExpression: no path is in the set
        if (path !== undefined && PINS.has(path)) {
            pinned = true;
        }
    });
    return pinned;
}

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

/** Deliberately narrow, the wider net is `no-sampled-value-in-test`'s. A test pinning the clock is out of reach: its reading is a constant it chose. A specification may sample (a per-run label). */
export const noSampledValueInExpectation = defineRule(
    {
        docs: row,
        messages: {
            sampledOracle: {
                found: 'a sampled value under `expect`',
                fix: "pin it with `clock.at('2026-01-01T00:00:00Z')`, or match it with an `iso8601` token or `match.uuid`",
            },
        },
        read: readAt(row, CATALOGUE_CHAPTER),
        type: 'problem',
    },
    {
        createOnce(context: Context): Visitor {
            const report = (found: AstNode[]): void => {
                for (const node of found) {
                    context.report({ messageId: 'sampledOracle', node });
                }
            };
            return {
                before: () => isTestRole(identityOf(context).role),
                CallExpression(node: AstNode) {
                    if (!isTestCallee(child(node, 'callee'))) {
                        return;
                    }
                    const callback = findTestCallback(childList(node, 'arguments'), context);
                    if (callback === undefined || pinsTheClock(callback)) {
                        return;
                    }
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
