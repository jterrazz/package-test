import { ruleTester } from '@jterrazz/test';

import { noSelfComparison } from '../no-self-comparison.js';

const SPEC = '/repo/specs/website/posts/title.spec.ts';
const UNIT = '/repo/src/__tests__/title.test.ts';

ruleTester().run('no-self-comparison', noSelfComparison, {
    invalid: [
        {
            name: 'A rendered title needs an independent expectation.',
            code: `expect(title).toBe(title);`,
            errors: [{ column: 0, line: 1, message: /compares `title` with itself/u }],
            filename: '/repo/src/__tests__/card.render.tsx',
        },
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
        {
            name: 'An index or an optional read can repeat the same field.',
            code: [
                'expect(rows[0].title).toBe(rows[0].title);',
                'expect(rows[1]?.title).toEqual(rows[1]?.title);',
                "expect(rows['0'].title).toEqual(rows[0].title);",
            ].join('\n'),
            errors: [
                { column: 0, line: 1, message: /compares `rows\[0\]\.title` with itself/u },
                { column: 0, line: 2, messageId: 'sameValue' },
                { column: 0, line: 3, messageId: 'sameValue' },
            ],
            filename: SPEC,
        },
        {
            name: 'A cast, a non-null assertion and a quoted key keep the same reading.',
            code: [
                'expect((post as Post).title).toEqual(post.title);',
                'expect(post.title!).toBe(post.title);',
                "expect(report.pages[0]!.data['name']).toBe(report.pages[0].data.name);",
            ].join('\n'),
            errors: [
                { column: 0, line: 1, messageId: 'sameValue' },
                { column: 0, line: 2, messageId: 'sameValue' },
                { column: 0, line: 3, messageId: 'sameValue' },
            ],
            filename: UNIT,
        },
    ],
    valid: [
        {
            name: 'Different positions and a single key containing a dot denote different fields.',
            code: [
                'expect(rows[0].title).toBe(rows[1].title);',
                "expect(post['a.b']).toBe(post.a.b);",
                'expect(read()[0]).toBe(read()[0]);',
                'expect(rows[next()]).toBe(rows[next()]);',
                'expect(rows[0].title).toBe(post.title);',
            ].join('\n'),
            filename: SPEC,
        },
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
