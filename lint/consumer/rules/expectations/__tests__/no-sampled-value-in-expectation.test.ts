import { ruleTester } from '@jterrazz/test';

import { noSampledValueInExpectation } from '../no-sampled-value-in-expectation.js';

const TEST_FILE = '/repo/src/domain/order.test.ts';

ruleTester().run('no-sampled-value-in-expectation', noSampledValueInExpectation, {
    invalid: [
        {
            name: 'The expected timestamp in an Expo test must be reproducible.',
            code: `test('stamps', () => { expect(card.at).toBe(Date.now()); });`,
            errors: [{ column: 44, line: 1, messageId: 'sampledOracle' }],
            filename: '/repo/src/__tests__/card.render.tsx',
        },
        {
            name: 'Keeping the date fixed leaves the UUID, duration and roll unpredictable.',
            code: `test('mints', () => {
                using _ = clock.at('2026-03-04T09:30:00Z');
                expect(stamp()).toStrictEqual({ at: Date.now(), id: randomUUID() });
                expect(roll()).toBe(Math.random());
                expect(performance.now()).toBe(100);
            });`,
            errors: [
                { column: 68, line: 3, messageId: 'sampledOracle' },
                { column: 36, line: 4, messageId: 'sampledOracle' },
                { column: 23, line: 5, messageId: 'sampledOracle' },
            ],
            filename: TEST_FILE,
        },
        {
            name: 'The date is a sample before taking the clock and after releasing it.',
            code: `test('stamps', () => {
                expect(stamp().at).toBe(Date.now());
                {
                    using _ = clock.at('2026-03-04T09:30:00Z');
                    expect(stamp().at).toBe(Date.now());
                }
                expect(new Date()).toEqual(stamp().at);
            });`,
            errors: [
                { column: 40, line: 2, messageId: 'sampledOracle' },
                { column: 23, line: 7, messageId: 'sampledOracle' },
            ],
            filename: TEST_FILE,
        },
        {
            name: 'Moving the scheduler without a starting date leaves the instant unknown.',
            code: `test('moves', async () => {
                using _ = clock.run(undefined);
                await clock.advance(500);
                expect(stamp().at).toBe(Date.now());
            });`,
            errors: [{ column: 40, line: 4, messageId: 'sampledOracle' }],
            filename: TEST_FILE,
        },
        {
            name: 'Calling the factory without a scoped clock does not declare a pin.',
            code: `test('stamps', () => {
                const pin = clock.at('2026-03-04T09:30:00Z');
                expect(stamp().at).toBe(Date.now());
            });`,
            errors: [{ column: 40, line: 3, messageId: 'sampledOracle' }],
            filename: TEST_FILE,
        },
        {
            name: 'The oracle IS a second reading of the clock.',
            code: `test('stamps', () => {
                expect(stamp().at).toBe(Date.now());
            });`,
            errors: [{ column: 40, line: 2, messageId: 'sampledOracle' }],
            filename: TEST_FILE,
        },
        {
            name: 'The subject side reads the machine.',
            code: `test('stamps', () => {
                expect(new Date()).toEqual(stamp().at);
            });`,
            errors: [{ column: 23, line: 2, messageId: 'sampledOracle' }],
            filename: TEST_FILE,
        },
        {
            name: "Buried inside a structural matcher's expected shape.",
            code: `test('stamps', () => {
                expect(stamp()).toStrictEqual({ at: Date.now(), id: randomUUID() });
            });`,
            errors: [
                { column: 52, line: 2, messageId: 'sampledOracle' },
                { column: 68, line: 2, messageId: 'sampledOracle' },
            ],
            filename: TEST_FILE,
        },
        {
            name: 'Entropy under the oracle.',
            code: `test('rolls', () => {
                expect(roll()).toBe(Math.random());
            });`,
            errors: [{ column: 36, line: 2, messageId: 'sampledOracle' }],
            filename: TEST_FILE,
        },
    ],
    valid: [
        {
            name: 'A scheduler with a chosen start fixes the date inside its scope.',
            code: `test('runs', () => {
                using _ = clock.run('2026-03-04T09:30:00Z');
                expect(new Date()).toEqual(stamp().at);
                expect(stamp()).toStrictEqual({ at: Date.now(), id: 'one' });
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'A call that is no test, and a test with no callback, hold no oracle.',
            code: "run(() => { expect(x).toBe(Date.now()); });\ntest('t');",
            filename: TEST_FILE,
        },
        {
            name: 'A pinned instant is not a sample.',
            code: `test('stamps', () => {
                expect(stamp().at).toEqual(new Date('2026-03-04T09:30:00Z'));
            });`,
            filename: TEST_FILE,
        },
        {
            name: "The clock primitive answers the same need, and the token the golden's.",
            code: `test('stamps', () => {
                using _ = clock.at('2026-03-04T09:30:00Z');
                expect(stamp().at).toEqual(new Date('2026-03-04T09:30:00Z'));
            });`,
            filename: TEST_FILE,
        },
        {
            name: "Sampled OUTSIDE the oracle: `no-sampled-value-in-test`'s net, not this one's.",
            code: `test('stamps', () => {
                const started = Date.now();
                expect(stamp().at).toBeInstanceOf(Date);
            });`,
            filename: TEST_FILE,
        },
        {
            name: 'A specification samples at startup and is out of reach by role.',
            code: `test('stamps', () => {
                expect(label()).toBe(Date.now());
            });`,
            filename: '/repo/specs/api/api.specification.ts',
        },
        {
            name: "Under a pinned clock a reading is the constant the test chose — which is what this rule's own message asks the author to do.",
            code: `test('stamps', () => {
                using _ = clock.at('2026-03-04T09:30:00Z');
                expect(stamp().at).toEqual(new Date());
                expect(Date.now()).toBe(1772616600000);
            });`,
            filename: TEST_FILE,
        },
    ],
});
