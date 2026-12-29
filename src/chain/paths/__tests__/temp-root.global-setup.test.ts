import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { describe, expect, test } from 'vitest';

import setup from '../temp-root.global-setup.js';

describe('setup', () => {
    test("the run's scratch directory belongs to the current user and process", () => {
        // Given - a temporary directory shared by several users and test runs
        const system = tmpdir();
        const user = process.getuid?.() ?? 'user';
        const parent = join(system, `jterrazz-test-runs-${user}`);

        // When - a project opens a fresh run
        const teardown = setup();
        const root = tmpdir();
        teardown();

        // Then - the directory names the process inside the current user's own folder
        expect(dirname(root)).toBe(parent);
        expect(/^(?<pid>\d+)-.+$/u.exec(basename(root))?.groups?.pid).toBe(String(process.pid));
    });

    test("the temp-root setup — a run's scratch lives and dies in one folder — every project joins the one root, and the teardown of the setup that made it removes it", () => {
        // Given - the run's temp directory, and two projects' setups
        const system = process.env.TMPDIR;
        const first = setup();
        const root = tmpdir();
        const second = setup();
        const scratch = mkdtempSync(join(tmpdir(), 'scratch-'));

        // When - the joined project tears down, then the one that made the root
        second();
        const afterJoined = existsSync(scratch);
        first();

        // Then - the scratch sat in the one root, which outlived the joined teardown only
        expect(dirname(scratch)).toBe(root);
        expect(afterJoined).toBe(true);
        expect(existsSync(root)).toBe(false);
        expect(process.env.TMPDIR).toBe(system);
    });
});
