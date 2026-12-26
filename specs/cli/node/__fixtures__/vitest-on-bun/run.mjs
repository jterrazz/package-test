import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const revision = spawnSync('bun', ['--revision'], { encoding: 'utf8' });
process.stdout.write(`bun ${(revision.stdout ?? '').trim()}\n`);
for (const pool of ['forks', 'threads', 'vmThreads']) {
    const report = `${pool}.json`;
    const run = spawnSync(
        'bun',
        ['--bun', 'node_modules/vitest/vitest.mjs', '--run', '--globals', '--pool', pool, '--reporter=json', `--outputFile=${report}`],
        { encoding: 'utf8' },
    );
    if (run.status !== 0) {
        process.stderr.write(`${run.stdout ?? ''}${run.stderr ?? ''}`);
        process.exitCode = 1;
    }
    const verdicts = JSON.parse(readFileSync(report, 'utf8'))
        .testResults.flatMap((file) => file.assertionResults)
        .map(({ status, title }) => `${title} ${status}`);
    process.stdout.write(`${pool}: ${verdicts.toSorted().join(', ')}\n`);
}
