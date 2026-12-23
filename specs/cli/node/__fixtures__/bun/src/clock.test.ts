import { clock } from '@jterrazz/test';

const INSTANT = '2026-03-04T09:30:00Z';

const isReal = (): boolean => Math.abs(Date.now() - (performance.timeOrigin + performance.now())) < 1000;

describe('clock under bun test', () => {
    test('at pins Date and Date.now at the stated instant', () => {
        using _ = clock.at(INSTANT);
        expect(new Date().toISOString()).toBe('2026-03-04T09:30:00.000Z');
        expect(Date.now()).toBe(Date.parse(INSTANT));
    });

    test('at gives the real calendar back when its scope ends', () => {
        {
            using _ = clock.at(INSTANT);
        }
        expect(isReal()).toBe(true);
    });

    test('at leaves the scheduler real', async () => {
        using _ = clock.at(INSTANT);
        const settled = await new Promise((resolve) => setTimeout(() => resolve('ran'), 1));
        expect(settled).toBe('ran');
        expect(new Date().toISOString()).toBe('2026-03-04T09:30:00.000Z');
    });

    test('advance moves the pinned calendar forward', async () => {
        using _ = clock.at(INSTANT);
        await clock.advance(60_000);
        expect(new Date().toISOString()).toBe('2026-03-04T09:31:00.000Z');
    });

    test('run fires what came due when the clock is advanced past it', async () => {
        using _ = clock.run(INSTANT);
        let fired = 'not yet';
        setTimeout(() => {
            fired = new Date().toISOString();
        }, 5000);
        expect(fired).toBe('not yet');
        await clock.advance(5000);
        expect(fired).toBe('2026-03-04T09:30:05.000Z');
    });

    test('a wait that a promise starts fires on the next advance', async () => {
        using _ = clock.run(INSTANT);
        const fired: string[] = [];
        const subject = async (): Promise<void> => {
            for (const wait of ['first', 'second']) {
                await new Promise((resolve) => setTimeout(resolve, 1000));
                fired.push(`${wait} at ${new Date().toISOString()}`);
            }
        };
        const run = subject();
        await clock.advance(1000);
        await clock.advance(1000);
        expect(fired).toStrictEqual([
            'first at 2026-03-04T09:30:01.000Z',
            'second at 2026-03-04T09:30:02.000Z',
        ]);
        await run;
    });

    test('run gives the real scheduler and calendar back when its scope ends', () => {
        {
            using _ = clock.run(INSTANT);
        }
        expect(vi.isFakeTimers()).toBe(false);
        expect(isReal()).toBe(true);
    });

    test('run with no instant freezes the real one', async () => {
        using _ = clock.run();
        const frozen = Date.now();
        await clock.advance(1000);
        expect(Date.now() - frozen).toBe(1000);
    });

    test('a second clock inside the first is refused, not nested', () => {
        using _ = clock.run(INSTANT);
        expect(() => clock.at('2026-03-05T00:00:00Z')).toThrow('found: clock.at(), and a clock is already pinned');
        expect(() => clock.run()).toThrow('found: clock.run(), and a clock is already pinned');
        expect(new Date().toISOString()).toBe('2026-03-04T09:30:00.000Z');
    });

    test('a calendar pinned by at refuses a second clock too', () => {
        using _ = clock.at(INSTANT);
        expect(() => clock.run()).toThrow('found: clock.run(), and a clock is already pinned');
    });

    test('advance with no clock pinned is refused', async () => {
        await expect(clock.advance(1000)).rejects.toThrow('found: clock.advance(), and no clock is pinned');
    });

    test('an instant that is not one is refused', () => {
        expect(() => clock.at('yesterday')).toThrow('found: clock.at("yesterday"), and "yesterday" is not an instant');
    });
});
