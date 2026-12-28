import { describe, expect, test } from 'vitest';

import { JsonAccessor } from '../json.js';

describe('JsonAccessor', () => {
    test('an invalid document — limits the preview of an invalid document to 200 characters', () => {
        // Given - a long document that cannot be parsed
        const preview = 'x'.repeat(200);
        const document = new JsonAccessor(`${preview}tail`, 'stdout', import.meta.dirname);

        // Then - the first line ends at the preview boundary
        expect(() => document.value).toThrow(`found: stdout is not valid JSON: ${preview}\n`);
    });
});
