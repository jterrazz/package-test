import { ruleTester } from '@jterrazz/test';

import { noSelfComparison } from '../no-self-comparison.js';

const SPEC = '/repo/specs/website/posts/title.spec.ts';
const UNIT = '/repo/src/__tests__/title.test.ts';

ruleTester().run('no-self-comparison', noSelfComparison, {
    invalid: [
        {
            name: 'A variable cannot be its own expected value in a module test.',
            code: 'expect(title).toBe(title);',
            errors: [{ column: 0, line: 1, message: /compares `title` with itself/u }],
            filename: UNIT,
        },
        {
            name: 'Repeated reply properties, including soft assertions.',
            code: [
                'expect(result.post.title).toEqual(result.post.title);',
                'expect.soft(result.user).toStrictEqual(result.user);',
                'expect(reply.body).toMatchObject(reply.body);',
                'expect(text).toMatch(text);',
            ].join('\n'),
            errors: [
                { column: 0, line: 1, messageId: 'sameValue' },
                { column: 0, line: 2, messageId: 'sameValue' },
                { column: 0, line: 3, messageId: 'sameValue' },
                { column: 0, line: 4, messageId: 'sameValue' },
            ],
            filename: SPEC,
        },
    ],
    valid: [
        {
            name: 'A previous reading and an explicit expectation both state values.',
            code: "expect(post.title).toBe(previous.title); expect(post.title).toBe('March');",
            filename: SPEC,
        },
        {
            name: 'Repeated calls and computed keys are independent evaluations.',
            code: 'expect(read().title).toEqual(read().title); expect(saved[key]).toBe(saved[key]); expect(1).toBe(2);',
            filename: SPEC,
        },
        {
            name: 'Other matchers, modifiers and calls do not compare two identical readings.',
            code: 'expect(items).toContain(items); expect(reply).resolves.toBe(reply); verify(title).toBe(title);',
            filename: UNIT,
        },
        {
            name: 'Code outside a test is outside this rule.',
            code: 'expect(value).toBe(value);',
            filename: '/repo/src/title.ts',
        },
    ],
});
