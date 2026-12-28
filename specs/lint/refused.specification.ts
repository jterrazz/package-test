import { specification } from '@jterrazz/test';

export async function openLint(options: Parameters<typeof specification.lint>[0]) {
    return await specification.lint(options);
}
