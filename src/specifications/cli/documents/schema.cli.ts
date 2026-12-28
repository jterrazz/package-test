#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { renderSchema } from '../../../../lint/kit/project/spec-schema.js';

const schemaPath = resolve(process.argv[2] ?? '.', 'schema/spec.schema.json');
mkdirSync(dirname(schemaPath), { recursive: true });
writeFileSync(schemaPath, renderSchema());
process.stdout.write('schema: regenerated schema/spec.schema.json\n');
