import { spawnSync } from 'node:child_process';

const revision = spawnSync('bun', ['--revision'], { encoding: 'utf8' });
const run = spawnSync('bun', ['test', ...process.argv.slice(2)], { encoding: 'utf8' });
const verdicts = (run.stderr ?? '')
    .split('\n')
    .filter((line) => /^\((?:pass|fail)\) /u.test(line))
    .map((line) => line.replace(/ \[[\d.]+m?s\]$/u, ''));
process.stdout.write(`bun ${(revision.stdout ?? '').trim()}\n${verdicts.toSorted().join('\n')}\n`);
if (run.status !== 0) {
    process.stderr.write(run.stderr ?? '');
}
process.exitCode = run.status ?? 1;
