import { resolve } from 'node:path';
import type { TestProjectInlineConfiguration } from 'vitest/config';

import { component } from '../component.project.js';

export function testOf(
    project: TestProjectInlineConfiguration,
): NonNullable<TestProjectInlineConfiguration['test']> {
    return project.test ?? {};
}

export function pluginNames(project: TestProjectInlineConfiguration): string[] {
    const plugins: unknown[] = Array.isArray(project.plugins) ? project.plugins : [];
    return plugins.flatMap((plugin) =>
        typeof plugin === 'object' && plugin !== null && 'name' in plugin
            ? [String(plugin.name)]
            : [],
    );
}

export const returnsNothing = async (): Promise<void> => undefined;

// outside: callers in plain JavaScript can supply any Vite option or factory.
export async function fromJavaScript(options: {
    root: string;
    vite: unknown;
}): Promise<TestProjectInlineConfiguration> {
    const project: unknown = await Reflect.apply(component, undefined, [options]);
    if (typeof project !== 'object' || project === null) {
        throw new TypeError('Expected a project');
    }
    return project;
}

/** The setup file a project wraps its renders through, written under the folder it resolves against. */
export function setupFileIn(folder: string): string[] {
    return [resolve(folder, '.artifacts/vitest/component-setup.mjs')];
}
