import { directory, packed } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { cli } from '../packed-cli.specification.js';

describe('appium', () => {
    test('npm accepts Appium 3 and 4 as optional peers of the installed package', async () => {
        // Given - the packed manifest next to each version a mobile project supplies
        const result = await cli
            .link('@jterrazz/test', packed())
            .fixture(directory('./__fixtures__/consumer/'))
            .exec('appium.mjs');

        // Then - a project upgrading to Appium 4 needs no peer override
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toMatch(`
            optional
            Appium 3.9.1 accepted
            Appium 4.1.0 accepted
            Appium 4.2.0 accepted
            Appium 4.0.0 rejected
            Appium 2.1.0 rejected
        `);
    });
});
