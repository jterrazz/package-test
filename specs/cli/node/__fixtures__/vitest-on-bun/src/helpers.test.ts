import { clock, mockOf, ruleTester } from '@jterrazz/test';
import { vi } from 'vitest';

type Mailer = { outbox: { count: (user: string) => number } };

const noDebugger = {
    create: (context) => ({
        DebuggerStatement: (node) => {
            context.report({ message: 'no debugger', node });
        },
    }),
};

test('on Bun', () => {
    expect('Bun' in globalThis).toBe(true);
});

test('mockOf doubles a nested member', () => {
    const mailer = mockOf<Mailer>();
    mailer.outbox.count.mockReturnValue(3);
    expect(mailer.outbox.count('ada')).toBe(3);
});

test('clock held by Vitest', () => {
    using _pinned = clock.at('2026-01-02T03:04:05Z');
    expect(vi.isFakeTimers()).toBe(true);
    expect(new Date().toISOString()).toBe('2026-01-02T03:04:05.000Z');
});

describe('ruleTester judges a rule', () => {
    ruleTester().run('no-debugger', noDebugger, {
        invalid: [{ code: 'debugger;', errors: [{ column: 0, line: 1, message: 'no debugger' }] }],
        valid: [],
    });
});
