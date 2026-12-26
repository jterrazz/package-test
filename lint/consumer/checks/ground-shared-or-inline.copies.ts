import { readFileSync, statSync } from 'node:fs';

import { listFiles } from '../../kit/project/tree.js';

export function sourcesBySize(rootDir: string): Map<number, string[]> {
    const sources = new Map<number, string[]>();
    for (const path of listFiles(rootDir, () => true)) {
        let size: number;
        try {
            ({ size } = statSync(path));
        } catch {
            continue;
        }
        const files = sources.get(size) ?? [];
        files.push(path);
        sources.set(size, files);
    }
    return sources;
}

// invariant: index sizes only when a golden needs comparison. The first byte match in tree order wins.
export function copySourceIn(rootDir: string): (target: string) => string | undefined {
    let sources: Map<number, string[]> | undefined;
    return (target) => {
        const bytes = readFileSync(target);
        sources ??= sourcesBySize(rootDir);
        return sources.get(bytes.length)?.find((path): boolean => {
            try {
                return path !== target && readFileSync(path).equals(bytes);
            } catch {
                return false;
            }
        });
    };
}
