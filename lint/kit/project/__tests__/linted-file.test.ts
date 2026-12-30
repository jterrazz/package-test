import { describe, expect, test } from 'vitest';

import {
    hasTestScenarios,
    identityOf,
    isProductionFile,
    segmentsOf,
    specsAnchorOf,
} from '../linted-file.js';
import type { LintedFile } from '../linted-file.js';
import { isProductionModule } from '../material.js';
import { projectSegments, roleOf } from '../role.js';
import { specsAnchor } from '../specs-anchor.js';

const linted = (physicalFilename: string, sourceCode: object = {}): LintedFile => ({
    physicalFilename,
    sourceCode,
});

describe('linted-file', () => {
    test('checks the steps of Expo render tests without enrolling them in the browser project', () => {
        // Given - a Jest test next to a helper and a component collected by Vitest
        const expo = linted('/repo/src/__tests__/card.render.tsx');
        const helper = linted('/repo/src/__tests__/card.render.fixtures.tsx');
        const browser = linted('/repo/src/__tests__/card.test.tsx');

        // Then - the two suites tell stories and only the browser runs the component project
        expect([expo, helper, browser].map(hasTestScenarios)).toStrictEqual([true, false, true]);
        expect(identityOf(expo).role).toBe('other');
        expect(identityOf(browser).role).toBe('component');
    });

    test('linted-file — what every rule asks, answered once per file — the answers are the ones the path functions give', () => {
        // Given - a spec under a specs tree
        const path = '/repo/specs/api/users/creation.spec.ts';
        const file = linted(path);

        // Then - each answer is its function's, read from the file's name
        expect(identityOf(file)).toStrictEqual(roleOf(path));
        expect(isProductionFile(file)).toBe(isProductionModule(path));
        expect(specsAnchorOf(file)).toStrictEqual(specsAnchor(path));
        expect(segmentsOf(file)).toStrictEqual(projectSegments(path));
    });

    test('linted-file — what every rule asks, answered once per file — a second rule asking about the same lint gets the answer the first one read', () => {
        // Given - one file's lint, asked twice
        const file = linted('/repo/specs/api/users/creation.spec.ts');
        const first = identityOf(file);

        // Then - the same object: the walk up the tree ran once
        expect(identityOf(file)).toBe(first);
    });

    test('linted-file — what every rule asks, answered once per file — another lint, or another file, is answered afresh', () => {
        // Given - one lint's answer
        const sourceCode = {};
        const first = identityOf(linted('/repo/specs/api/users/creation.spec.ts', sourceCode));

        // Then - a new lint of the same file reads again, and so does another file on the same key
        expect(identityOf(linted('/repo/specs/api/users/creation.spec.ts'))).not.toBe(first);
        expect(identityOf(linted('/repo/src/users/create.ts', sourceCode)).role).toBe('other');
    });
});
