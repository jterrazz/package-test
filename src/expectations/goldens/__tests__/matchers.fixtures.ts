import { chai } from 'vitest';

import { REFUSAL_WHY } from '../../../chain/refusals/rows.js';
import { directory, file } from '../../../disk/spec-path.js';
import type { DatabasePort } from '../../../services/database.port.js';
import { ContainerAccessor } from '../../command/container.js';
import { TableAccessor } from '../../table/table.js';

type Registered = (...args: unknown[]) => unknown;

function isMatcher(value: unknown): value is Registered {
    return typeof value === 'function';
}

/** A registered matcher reached by the name no member access spells, as the golden routing reaches it. */
export function registered(subject: unknown, name: string, negated = false): Registered {
    const assertion = chai.expect(subject);
    const target = negated ? assertion.not : assertion;
    const matcher: unknown = Reflect.get(target, name);
    if (!isMatcher(matcher)) {
        throw new TypeError(`No matcher registered as ${name}`);
    }
    return (...args) => Reflect.apply(matcher, target, args);
}

/** The message of what the call throws, or the empty text when it throws nothing. */
export function refusalOf(call: () => unknown): string {
    try {
        call();
        return '';
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}

/** A refusal of the one-verb rule, whole. */
export function oneVerb(found: string, fix: string): string {
    return [
        `found: ${found}`,
        `why: ${REFUSAL_WHY['one-verb-per-meaning']}`,
        `fix: ${fix}`,
        'read: docs/reference/linting.md#one-verb-per-meaning',
    ].join('\n');
}

export function absentContainer(): ContainerAccessor {
    return new ContainerAccessor({
        containerId: null,
        inspectData: null,
        resultOf: () => {
            throw new Error('an absent container runs no command');
        },
        testDir: '/tmp',
    });
}

export function tableOf(rows: unknown[][]): TableAccessor {
    const database: DatabasePort = {
        columns: async () => ['id'],
        query: async (_table, columns) =>
            await Promise.resolve(columns.join(',') === '*' ? rows : []),
        reset: async () => {
            await Promise.resolve();
        },
        seed: async () => {
            await Promise.resolve();
        },
    };
    return new TableAccessor('orders', database);
}

/** `passed`, or the message of the error an awaited assertion rejects with. */
export async function settled(assertion: Promise<unknown>): Promise<string> {
    try {
        await assertion;
        return 'passed';
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}

/** What `toBeEmpty` says of a subject, negated or not: `passed`, or the first line of its refusal. */
export async function emptiness(subject: unknown, negated = false): Promise<string> {
    return await settled(Promise.resolve(registered(subject, 'toBeEmpty', negated)()));
}

/** The refusal a matcher gives a subject handed a value it takes no such kind of. */
export const refused = (subject: unknown, value: unknown): string =>
    refusalOf(() => {
        registered(subject, 'toMatch')(value);
    });

// invariant: these names belong to the hand-built accessor's root, independent of the test file.
export function expectedFile(name: string) {
    return file(`./__expected__/${name}` as const);
}

export function expectedTree(name: string) {
    return directory(`./__expected__/${name}/` as const);
}
