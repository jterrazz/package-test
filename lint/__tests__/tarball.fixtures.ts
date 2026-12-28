import { execFileSync } from 'node:child_process';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';

import { isRecord } from '../kit/project/json-shape.js';

/** `npm pack --json` prints one report per package: in a list under npm 11, the one Node 24 ships, keyed by its name under npm 12. */
export function packedFilenames(report: string): string[] {
    const parsed: unknown = JSON.parse(report);
    const reports: unknown[] = Array.isArray(parsed)
        ? parsed
        : Object.values(isRecord(parsed) ? parsed : {});
    return reports.flatMap((entry) => {
        const filename = isRecord(entry) ? entry.filename : undefined;
        return typeof filename === 'string' ? [filename] : [];
    });
}

/** A `node_modules` beside the extracted `package/` points at this repository's install, so an entry resolves its dependencies as in a consumer's. */
export function extractTarball(root: string, into: string): string {
    const output = execFileSync(
        'npm',
        ['pack', '--json', '--ignore-scripts', '--pack-destination', into],
        { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    for (const filename of packedFilenames(output)) {
        execFileSync('tar', ['-xzf', join(into, filename), '-C', into]);
    }
    symlinkSync(join(root, 'node_modules'), join(into, 'node_modules'), 'dir');
    return join(into, 'package');
}
