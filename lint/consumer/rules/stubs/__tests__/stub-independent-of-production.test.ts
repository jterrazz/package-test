import { ruleTester } from '@jterrazz/test';
import { join } from 'node:path';

import { packageWith } from '../../../../__tests__/package-tree.fixtures.js';
import { stubIndependentOfProduction } from '../stub-independent-of-production.js';

const root = packageWith({
    'package.json': JSON.stringify({
        name: 'site',
        imports: {
            '#event': './src/event.js',
            '#conditional': { test: './src/event.fixtures.js', default: './src/event.js' },
        },
    }),
    'tsconfig.json': JSON.stringify({
        compilerOptions: {
            paths: { '@app/*': ['./src/*'], '@jterrazz/test/stubs': ['./src/index.stubs.ts'] },
        },
    }),
    'src/event.ts': "export type Event={title:string}; export const headline = 'Monday';",
    'src/index.stubs.ts': 'export const http={};',
    'src/data.json': '{}',
    'src/event.fixtures.ts': "export const event = { title:'Monday' };",
    'specs/api/__setup__/stubs/http/event.ts': 'export default {};',
    'specs/api/__setup__/helpers.ts': 'export const fake=1;',
});
const filename = join(root, 'specs/api/__setup__/stubs/http/event.ts');
const facade = join(root, 'specs/api/__setup__/stubs/news.stubs.ts');

ruleTester().run('stub-independent-of-production', stubIndependentOfProduction, {
    invalid: [
        {
            filename,
            code: "export * from '#conditional';",
            errors: [{ line: 1, column: 14, messageId: 'coupled' }],
        },
        {
            filename,
            code: "import { headline } from '../../../../../src/event.js';",
            errors: [{ line: 1, column: 25, messageId: 'coupled' }],
        },
        {
            filename: facade,
            code: "import {type Event,headline} from '@app/event';",
            errors: [{ line: 1, column: 34, messageId: 'coupled' }],
        },
        {
            filename,
            code: "export * from '#event';",
            errors: [{ line: 1, column: 14, messageId: 'coupled' }],
        },
        {
            filename,
            code: "export {type Event, headline} from '#event';",
            errors: [{ line: 1, column: 35, messageId: 'coupled' }],
        },
        {
            filename,
            code: "import '#event';",
            errors: [{ line: 1, column: 7, messageId: 'coupled' }],
        },
        {
            filename,
            code: "const entry=await import('#event');",
            errors: [{ line: 1, column: 25, messageId: 'coupled' }],
        },
        {
            filename,
            code: "const entry=require('#event');",
            errors: [{ line: 1, column: 20, messageId: 'coupled' }],
        },
        {
            filename,
            code: "import entry = require('#event');",
            errors: [{ line: 1, column: 23, messageId: 'coupled' }],
        },
    ],
    valid: [
        { filename, code: "import type {Event} from '#event';" },
        { filename, code: "import { type Event } from '#event';" },
        { filename, code: "export type {Event} from '#event';" },
        { filename, code: "export {type Event} from '#event';" },
        { filename, code: "type Seen=import('#event').Event;" },
        { filename, code: "import type entry = require('#event');" },
        { filename, code: "import {event} from '@app/event.fixtures';" },
        { filename, code: "import data from '@app/data.json' with { type:'json' };" },
        { filename, code: "import {fake} from '../../helpers.js';" },
        { filename, code: "import {http} from '@jterrazz/test/stubs';" },
        { filename, code: "import missing from '@app/absent.js';" },
        { filename: facade, code: "import entry from './http/event.js';" },
        {
            filename: join(root, 'specs/api/api.specification.ts'),
            code: "import {headline} from '#event';",
        },
        { filename: join(root, 'src/stubs/sample.ts'), code: "import {headline} from '#event';" },
    ],
});
