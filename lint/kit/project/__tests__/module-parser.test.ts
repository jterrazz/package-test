import { describe, expect, test } from 'vitest';

import { hasParser, parseProgram } from '../module-parser.js';

describe('module-parser', () => {
    test('hasParser — refuses a missing or non-callable native binding', () => {
        // Given - no module, two broken exports, and a working parser
        const bindings = [null, {}, { parseSync: 0 }, { parseSync: () => ({}) }];

        // Then - the last binding alone can parse a module
        expect(bindings.map(hasParser)).toStrictEqual([false, false, false, true]);
    });

    test('parseProgram — parses a module into the ESTree shape a rule reads', () => {
        // Given - a typed module naming another
        const program = parseProgram(
            'a.ts',
            "import type { A } from './a.js';\nexport const b: A = 1;\n",
        );

        // Then - a program whose first statement carries the specifier as a literal
        expect(program).toMatchObject({
            body: [
                { importKind: 'type', source: { type: 'Literal', value: './a.js' } },
                { type: 'ExportNamedDeclaration' },
            ],
            type: 'Program',
        });
    });

    test('parseProgram — answers nothing for a source that does not parse', () => {
        // Given - a module cut in the middle of a statement
        // Then - no program to walk
        expect(parseProgram('a.ts', 'export const = ;')).toBeUndefined();
    });
});
