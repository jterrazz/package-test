import { ruleTester } from '@jterrazz/test';

import { noExistenceOnlyAssertion } from '../no-existence-only-assertion.js';

const TEST_FILE = '/repo/src/domain/order.test.ts';

ruleTester().run('no-existence-only-assertion', noExistenceOnlyAssertion, {
    invalid: [
        {
            name: 'Finding a headline alone says nothing about its words.',
            code: `test('shows a headline', () => { expect(headline()).toBeDefined(); });`,
            errors: [{ column: 0, line: 1, messageId: 'existenceOnly' }],
            filename: '/repo/src/__tests__/card.render.tsx',
        },
        {
            name: 'A const arrow as the body of test.each cannot stop at presence.',
            code: `const saves = title => { expect(load(title)).toBeDefined(); };
                test.each(['March'])('saves %s', saves);`,
            errors: [{ column: 16, line: 2, messageId: 'existenceOnly' }],
            filename: TEST_FILE,
        },
        {
            name: 'Several existence checks still accept the wrong item and the wrong notification.',
            code: `test.each([1])('builds', async () => {
                expect.soft(build()).toBeDefined();
                await expect(load()).resolves.not.toBeUndefined();
                expect(onSent).toHaveBeenCalled();
            });`,
            errors: [{ column: 0, line: 1, messageId: 'existenceOnly' }],
            filename: TEST_FILE,
        },
        {
            name: 'The whole proof is that something came back.',
            code: `test('builds', () => {
                expect(build()).toBeDefined();
            });`,
            errors: [
                {
                    column: 0,
                    line: 1,
                    message: /^found: the test checks only that a value exists/u,
                },
            ],
            filename: TEST_FILE,
        },
        {
            name: 'The negated form says no more.',
            code: `test('builds', () => {
                expect(build()).not.toBeNull();
            });`,
            errors: [
                {
                    column: 0,
                    line: 1,
                    messageId: 'existenceOnly',
                },
            ],
            filename: TEST_FILE,
        },
        {
            code: `test('notifies', () => {
                notify({ onSent });
                expect(onSent).toHaveBeenCalled();
            });`,
            errors: [{ column: 0, line: 1, messageId: 'existenceOnly' }],
            filename: TEST_FILE,
        },
    ],
    valid: [
        {
            name: 'A compile-time contract makes no existence check.',
            code: `test('returns a title', () => {
                expectTypeOf(title).returns.toEqualTypeOf<string>();
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'An exact absence or value describes the outcome regardless of assertion order.',
            code: `test('no account', () => {
                expect(account).toBeNull();
                expect(session).toBeDefined();
            });
            test('no result', () => {
                expect(row).toBeUndefined();
                expect(session).not.toBeNull();
            });
            test('no notification', () => {
                expect(account).not.toBeUndefined();
                expect(onSent).not.toHaveBeenCalled();
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'A call checked with its arguments is no bare check, a call that is no test and production code are not judged.',
            code: `test('notifies', () => {
                expect(onClose).toHaveBeenCalled(1);
            });
            run(() => {
                expect(x).toBeDefined();
            });
            test('t');`,
            filename: TEST_FILE,
        },
        {
            code: `test('builds', () => {
                expect(build()).toBeDefined();
            });`,
            filename: '/repo/src/domain/order.ts',
        },
        {
            name: 'A precondition beside the real oracle.',
            code: `test('builds', () => {
                const result = build();
                expect(result).toBeDefined();
                expect(result.name).toBe('widget');
            });`,
            filename: TEST_FILE,
        },
        {
            code: `test('builds', () => {
                expect(build()).toBeTruthy();
            });`,
            filename: TEST_FILE,
        },
        {
            code: `test('refuses', () => {
                expect(() => build(null)).toThrow();
            });`,
            filename: TEST_FILE,
        },
        {
            code: `test('refuses', () => {
                expect(() => build(null)).toThrow('name is required');
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'A real oracle.',
            code: `test('builds', () => {
                expect(build().name).toBe('widget');
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'A precise negative: nothing happened, which nothing else states.',
            code: `test('stays open', () => {
                open({ onClose });
                expect(onClose).not.toHaveBeenCalled();
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'A soft assertion is an assertion — two oracles, not one.',
            code: `test('builds', () => {
                const result = build();
                expect.soft(result.name).toBe('widget');
                expect(result).toBeDefined();
            });`,
            filename: TEST_FILE,
        },
    ],
});
