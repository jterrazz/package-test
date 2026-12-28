import { createRequire } from 'node:module';
import type { parseSync } from 'oxc-parser';

import { isRecord } from './json-shape.js';

// outside: parsed into the ESTree shape oxlint hands a rule; the native binding loads on the first parse, never at import.

let parse: typeof parseSync | undefined;

export function hasParser(value: unknown): value is { parseSync: typeof parseSync } {
    return isRecord(value) && typeof value.parseSync === 'function';
}

export function parsedModule(filename: string, source: string): ReturnType<typeof parseSync> {
    // Stryker disable next-line ConditionalExpression: a cache: loading the binding again answers the same parser
    if (parse === undefined) {
        const loaded: unknown = createRequire(import.meta.url)('oxc-parser');
        if (!hasParser(loaded)) {
            throw new TypeError('Expected oxc-parser to provide parseSync');
        }
        parse = loaded.parseSync;
    }
    return parse(filename, source);
}

export function parseProgram(filename: string, source: string): unknown {
    const { errors, program } = parsedModule(filename, source);
    return errors.length === 0 ? program : undefined;
}
