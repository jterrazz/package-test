import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const installed = join('node_modules', '@jterrazz', 'test');
const manifest = readFileSync(join(installed, 'package.json'), 'utf8');
const { peerDependenciesMeta } = JSON.parse(manifest);
const results = [peerDependenciesMeta.appium?.optional ? 'optional' : 'required'];

// Only manifests are needed for npm to check the peer. Keep the fixture's own install out of that tree.
const project = 'mobile';
const server = join('node_modules', 'appium');
mkdirSync(join(project, installed), { recursive: true });
mkdirSync(join(project, server), { recursive: true });
writeFileSync(join(project, installed, 'package.json'), manifest);
writeFileSync(
    join(project, 'package.json'),
    JSON.stringify({ name: project, dependencies: { '@jterrazz/test': '*', appium: '*' } }),
);
for (const version of ['3.9.1', '4.1.0', '4.2.0', '4.0.0', '2.1.0']) {
    writeFileSync(join(project, server, 'package.json'), JSON.stringify({ name: 'appium', version }));
    const { status, stdout } = spawnSync('npm', ['ls', '--offline', '--all', '--json', 'appium'], {
        cwd: project,
        encoding: 'utf8',
    });
    const peer = JSON.parse(stdout).dependencies['@jterrazz/test'].dependencies.appium;
    if (peer.version !== version || (status !== 0 && !peer.invalid)) {
        throw new Error(`Unexpected npm verdict for Appium ${version}`);
    }
    results.push(`Appium ${version} ${status === 0 ? 'accepted' : 'rejected'}`);
}
process.stdout.write(`${results.join('\n')}\n`);
