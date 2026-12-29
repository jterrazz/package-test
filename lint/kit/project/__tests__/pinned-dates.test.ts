import { describe, expect, test } from 'vitest';

import { isNode, isSampledValue, nodeEnd, nodeStart, walk } from '../ast.js';
import { parseProgram } from '../module-parser.js';
import { pinnedDatesIn } from '../pinned-dates.js';

function uncontrolledReadings(source: string): string[] {
    const program = parseProgram('dates.test.ts', source);
    if (!isNode(program)) {
        throw new Error('Expected a valid clock example');
    }
    const pinned = pinnedDatesIn(program);
    const readings: string[] = [];
    walk(program, (node) => {
        if (isSampledValue(node) && !pinned(node)) {
            readings.push(source.slice(nodeStart(node), nodeEnd(node)));
        }
    });
    return readings;
}

describe('pinned dates', () => {
    test('pinnedDatesIn — each clock covers only its own block, including nested reads', () => {
        // Given - two separate clocks around a reading between them
        const source = `
            {
                using first = clock.at('2026-03-04T09:30:00Z');
                if (ready) { collect(Date.now(), Math.random()); }
            }
            collect(new Date());
            {
                using second = clock.run('2026-03-05T09:30:00Z');
                collect(new Date(), performance.now());
            }
        `;

        // Then - each clock fixes its own calendar and leaves the other sources alone
        expect(uncontrolledReadings(source)).toStrictEqual([
            'Math.random()',
            'new Date()',
            'performance.now()',
        ]);
    });

    test('pinnedDatesIn — an explicitly absent start gives the scheduler no calendar origin', () => {
        // Given - the caller elects to control timers without choosing a date
        const source = `
            { using first = clock.run(void 0); collect(Date.now()); }
            { using next = clock.run(undefined as undefined); collect(new Date()); }
        `;

        // Then - both calendar readings still depend on the machine
        expect(uncontrolledReadings(source)).toStrictEqual(['Date.now()', 'new Date()']);
    });

    test.each([
        ['clock.run(undefined!)', ['Date.now()']],
        ['clock.run(...[])', ['Date.now()']],
        ['clock.run(...[undefined])', ['Date.now()']],
        ['clock.run(...[, start])', ['Date.now()']],
        ['clock.run(...schedule)', ['Date.now()']],
        ['tools[chosen](start)', ['Date.now()']],
        ['resource', ['Date.now()']],
        ['new clock.at(start)', ['Date.now()']],
        ['clock.run((undefined))', ['Date.now()']],
        ['clock.at(start) as Disposable', []],
        ['clock.at(start)!', []],
        ['<Disposable>clock.at(start)', []],
        ['clock.run(start) satisfies Disposable', []],
        ['clock.run(...[start] as const)', []],
    ] as const)(
        'pinnedDatesIn — reads the clock and its first argument through types in %s',
        (resource, expected) => {
            // Given - the same date read after acquiring a resource
            const source = `{ using fixed = ${resource}; collect(Date.now()); }`;

            // Then - only a clock with an explicit start controls the reading
            expect(uncontrolledReadings(source)).toStrictEqual(expected);
        },
    );
});
