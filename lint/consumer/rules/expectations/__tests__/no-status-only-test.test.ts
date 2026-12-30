import { ruleTester } from '@jterrazz/test';

import { noStatusOnlyTest } from '../no-status-only-test.js';

const SPEC = '/repo/specs/api/events/create-event.test.ts';

ruleTester().run('no-status-only-test', noStatusOnlyTest, {
    invalid: [
        {
            name: 'A successful request in an Expo test leaves the screen unchecked.',
            code: `test('opens a card', () => { expect(reply.status).toBe(200); });`,
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: '/repo/src/__tests__/card.render.tsx',
        },
        {
            name: 'A status in a named callback still needs a body or an effect.',
            code: `function saved() { expect(reply.status).toBe(201); }
                test('creates', saved);`,
            errors: [{ column: 16, line: 2, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'A partial status object and a status property leave the body unspecified.',
            code: `test('retry', async () => {
                await expect(retry()).resolves.toMatchObject({ status: 503 });
                expect(reply).toHaveProperty('status', 200);
            });`,
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'An object containing only a numeric status still needs a value.',
            code: "test('refusal', () => { expect(result).toStrictEqual({ 'status': 422 }); });",
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'A full equality on the status envelope is still only a code.',
            code: "test('idle', () => { expect(reply).toEqual({ status: 204 }); });",
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'A status beside an existence check still accepts any response body.',
            code: `test('incomplete', () => {
                expect.soft(result.status).toBe(200);
                expect(result.body).toBeDefined();
            });`,
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'Strict equality on the status alone also misses the body.',
            code: "test('missing', () => { expect(result.status).toStrictEqual(404); });",
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: "A lone status probe as the test's sole assertion.",
            code: `test('rejects', async () => {
                expect(result.status).toBe(422);
            });`,
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'Several status probes, still nothing but status probes.',
            code: `it('statuses', async () => {
                expect(result.response.status).toEqual(201);
                expect(first.status).toBe(200);
            });`,
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
        {
            name: 'The first and the last status, and a probe beside an assertion of another runner, are status probes.',
            code: `test('edges', async () => {
                expect(result.status).toBe(100);
                expect(result.status).toEqual(599);
                assert(result.status).toBe(200);
            });`,
            errors: [{ column: 0, line: 1, messageId: 'statusOnlyProbe' }],
            filename: SPEC,
        },
    ],
    valid: [
        {
            name: 'Another key or an explicit response body adds value.',
            code: `test('result', () => { expect(reply).toStrictEqual({ status: 422, body: 'missing' }); });
                test('response', () => { expect(reply).toMatchObject({ message: 422 }); });
                test('count', () => { expect(result).toHaveProperty('count', 200); });
                test('state', () => { expect(result).toHaveProperty('status', 'open'); });
                test('metadata', () => { expect(result).toMatchObject({ status: 'ready' }); });
                test('headers', () => { expect(response).toContainEqual({ status: 200 }); });`,
            filename: SPEC,
        },
        {
            name: 'A soft value assertion is a real check of the response.',
            code: "test('created', () => { expect(result.status).toBe(201); expect.soft(result.id).toBe(17); });",
            filename: SPEC,
        },
        {
            name: 'What is no status — out of range, a fraction, a string, a name, nothing — or no equality, or no `.status`, is no probe.',
            code: [
                "test('t', () => { check(result.status).toBe(200); });",
                "test('t', () => { expect().toBe(200); });",
                "test('t', () => { expect(result.status).toBe(99); });",
                "test('t', () => { expect(result.status).toBe(600); });",
                "test('t', () => { expect(result.status).toBe(200.5); });",
                "test('t', () => { expect(result.status).toBe('200'); });",
                "test('t', () => { expect(result.status).toBe(code); });",
                "test('t', () => { expect(result.status).toBe(); });",
                "test('t', () => { expect(result.status).toBeGreaterThan(200); });",
                "test('t', () => { expect(result.status)['toBe'](200); });",
                "test('t', () => { expect(status).toBe(200); });",
                "test('t', () => { expect(result.code).toBe(200); });",
            ].join('\n'),
            filename: SPEC,
        },
        {
            name: 'A test with no assertion, one with no callback, and a call that is no test say nothing.',
            code: "test('t', () => { run(); });\ntest('t');\nrun(() => { expect(result.status).toBe(200); });",
            filename: SPEC,
        },
        {
            name: 'A status probe NEXT TO a golden — the scalpel allowance, silent.',
            code: `test('created', async () => {
                expect(result.status).toBe(201);
                expect(result.response).toMatch(file('./__expected__/created.http'));
            });`,
            filename: SPEC,
        },
        {
            name: 'A status probe alongside a row assertion, silent.',
            code: `test('persists', async () => {
                expect(result.status).toBe(201);
                await expect(result.table('users')).toMatch([[1, 'Ada']]);
            });`,
            filename: SPEC,
        },
        {
            name: 'A status probe alongside a toContain, silent.',
            code: `test('body', async () => {
                expect(result.status).toBe(200);
                expect(result.stdout).toContain('ok');
            });`,
            filename: SPEC,
        },
        {
            name: 'A string toBe on .status (container status) is not a status probe.',
            code: `test('running', async () => {
                expect(neo.status).toBe('running');
            });`,
            filename: SPEC,
        },
        {
            name: 'The golden form — no status probe at all.',
            code: `test('golden', async () => {
                expect(result.response).toMatch(file('./__expected__/created.http'));
            });`,
            filename: SPEC,
        },
        {
            name: 'Outside specs/ the rule is inert.',
            code: `test('not a spec', async () => {
                expect(result.status).toBe(422);
            });`,
            filename: '/repo/src/specification/thing.ts',
        },
        {
            name: 'Not inside a test callback — a bare status probe at module scope.',
            code: `expect(result.status).toBe(422);`,
            filename: SPEC,
        },
    ],
});
