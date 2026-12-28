import type { Preset } from '@jterrazz/typescript/config';
import { fileURLToPath } from 'node:url';

import { TEST_COMMENT_OPENINGS } from '../consumer/rulebook/preset.js';
import { ARCHITECTURE } from './checks/architecture.js';
import { selfChecker } from './checks/checker.js';
import { sourceRootHoldsKnownEntries } from './checks/source-root-holds-known-entries.js';
import { checkSpecimenFiledByCapability as specimenChecker } from './checks/specimen-filed-by-capability.js';
import { matrixVocabulary } from './corpus/matrix.js';
import { selfPluginRules } from './rules/plugin.js';

export { SELF_CHECKER_PASS_IDS } from './checks/checker.js';

export function self(): Preset {
    return {
        checker: {
            label: 'Self (@jterrazz/test)',
            module: fileURLToPath(new URL('self.js', import.meta.url)),
        },
        layers: [...ARCHITECTURE],
        name: 'self',
        names: [sourceRootHoldsKnownEntries],
        oxlint: {
            jsPlugins: [fileURLToPath(new URL('plugin.js', import.meta.url))],
            rules: {
                ...selfPluginRules,
                'jterrazz-typescript/comment-states-its-kind': [
                    'error',
                    { openings: [...TEST_COMMENT_OPENINGS, 'env-sanction:', 'RUNTIME '] },
                ],
            },
        },
        package: '@jterrazz/test',
    };
}

export const checkSpecimenFiledByCapability = specimenChecker(matrixVocabulary);

export const SELF_CHECKER = selfChecker(checkSpecimenFiledByCapability);
