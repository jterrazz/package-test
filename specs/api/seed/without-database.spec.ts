import { file } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { api } from '../bare.specification.js';

describe('without-database', () => {
    test('seed() without any declared SQL database fails with a clear error', async () => {
        // Given - an api runner whose services record declares no database
        // Then - the chain fails because nothing can execute the SQL
        await expect(api.seed(file('../__seeds__/one-user.sql')).get('/')).rejects.toThrow(
            [
                'found: seed(), and no database is declared',
                'why: A seed writes into a declared database.',
                "fix: declare a database in the specification's `services` (`postgres()` or `sqlite()`), or drop the seed",
                'read: docs/reference/services.md#the-database-rule',
            ].join('\n'),
        );
    });
});
