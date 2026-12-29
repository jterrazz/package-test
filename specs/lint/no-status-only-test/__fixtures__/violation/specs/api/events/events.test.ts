import { describe, expect, test } from 'vitest';

describe('events', () => {
test('rejects an invalid payload', () => {
    // Given - an API result
    const result = call();

    // Then - the test's only assertion is a lone status probe (`no-status-only-test` warn)
    expect(result.status).toBe(422);
});

test('accepts any error message', () => {
    // Given - an invalid request
    const result = call();
    // Then - even an unrelated error would pass
    expect.soft(result.status).toStrictEqual(422);
    expect(result.body).toBeDefined();
});

test('forgets what the retry actually returned', async () => {
    // Given - a failure and a retry
    const reply = await retry();
    // Then - these codes would accept an unrelated card
    expect(reply).toMatchObject({ status: 200 });
    expect(reply).toHaveProperty('status', 200);
});
});
