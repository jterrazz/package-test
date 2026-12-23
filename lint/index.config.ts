// oxlint-disable-next-line import/no-empty-named-blocks, unicorn/require-module-specifiers -- the `test` section the entry types is an augmentation of `@jterrazz/typescript/config`, which a program sees only when it imports the module declaring it
import type {} from './kit/project/settings.js';

export { testPreset as test } from './consumer/rulebook/preset.js';
export type { TestPresetOptions } from './consumer/rulebook/preset.js';
export type { TestProject, TestSettings, TestSpecification } from './kit/project/settings.js';
