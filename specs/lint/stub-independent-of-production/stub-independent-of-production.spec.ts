import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../lint.specification.js';

describe('stub-independent-of-production', () => {
    test('a stub can name the contract and supply its own reply', async () => {
        // Given - a type import and a fixed title the product cannot change
        const result = await lint.fixture(directory('./__fixtures__/compliant/')).run();

        // Then - a shared type is allowed
        expect(result.report).toMatch('');
    });

    test('a stub cannot borrow its answer from the application', async () => {
        // Given - a service response containing the headline it should check
        const result = await lint.fixture(directory('./__fixtures__/violation/')).run();

        // Then - the report points to the exact import and explains the independent source
        expect(result.report).toMatch(`
            specs/api/__setup__/stubs/http/event.ts:3:38  jterrazz(stub-independent-of-production)
                found: a stub imports a runtime value from "../../../../../src/event.js"
                why: A stub supplies its own requests and replies and may share only types with production code.
                fix: state the external contract in the stub or its fixtures and import only the type
                read: docs/reference/linting.md#stub-independent-of-production
        `);
    });
});
