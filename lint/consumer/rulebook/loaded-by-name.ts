import { posix } from 'node:path';

import { isRecord } from '../../kit/project/json-shape.js';

const recordOf = (value: unknown): Readonly<Record<string, unknown>> =>
    isRecord(value) ? value : {};

// outside: the files a project's test section names for vitest to load by their path (the component project's `wrap`), which no import reaches.
export function loadedByName(section: Readonly<Record<string, unknown>>): string[] {
    return Object.values(recordOf(section.projects)).flatMap((project) => {
        const { root, wrap } = recordOf(project);
        return typeof wrap === 'string'
            ? [posix.normalize(typeof root === 'string' ? posix.join(root, wrap) : wrap)]
            : [];
    });
}
