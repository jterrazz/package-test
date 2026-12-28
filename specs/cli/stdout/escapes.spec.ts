import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { cli } from '../cli.specification.js';

describe('escapes', () => {
    test('comparisons see clean text while .raw keeps the escapes', async () => {
        // Given - output wrapped in ANSI escapes, no transform configured
        const result = await cli.fixture(directory('../__fixtures__/specimen-cli/')).exec('ansi');

        // Then - matchers compare the stripped form
        expect(result.stdout.text).toContain('red plain bold');
        expect(result.stdout).toMatch(`
            red plain bold
        `);

        // Then - the raw accessor keeps the escapes
        expect(result.stdout.raw).toBe('\u001B[31mred\u001B[0m plain \u001B[1mbold\u001B[0m\n');
    });
});
