import { isProductionModule } from './material.js';
import { isTestRole, projectSegments, roleOf } from './role.js';
import type { FileIdentity } from './role.js';
import { specsAnchor } from './specs-anchor.js';
import type { SpecsAnchor } from './specs-anchor.js';

/** Keyed on `context.sourceCode`, the one object oxlint hands every rule for a file, so a `WeakMap` drops the answers when its lint ends; the filename is checked too, for a map created before oxlint patched `WeakMap`. */

export type LintedFile = { readonly physicalFilename: string; readonly sourceCode: object };

type Answers = {
    anchor?: SpecsAnchor | undefined;
    anchorRead: boolean;
    filename: string;
    identity?: FileIdentity;
    production?: boolean;
    segments?: string[];
};

const answers = new WeakMap<object, Answers>();

function answersFor(file: LintedFile): Answers {
    const filename = file.physicalFilename;
    const known = answers.get(file.sourceCode);
    if (known?.filename === filename) {
        return known;
    }
    const fresh: Answers = { anchorRead: false, filename };
    answers.set(file.sourceCode, fresh);
    return fresh;
}

export function identityOf(file: LintedFile): FileIdentity {
    const kept = answersFor(file);
    kept.identity ??= roleOf(kept.filename);
    return kept.identity;
}

/** Jest collects Expo's `.render.tsx` tests separately from the browser component project. */
export function hasTestScenarios(file: LintedFile): boolean {
    return isTestRole(identityOf(file).role) || file.physicalFilename.endsWith('.render.tsx');
}

export function isProductionFile(file: LintedFile): boolean {
    const kept = answersFor(file);
    kept.production ??= isProductionModule(kept.filename);
    return kept.production;
}

export function specsAnchorOf(file: LintedFile): SpecsAnchor | undefined {
    const kept = answersFor(file);
    // Stryker disable ConditionalExpression,BooleanLiteral: a cache: reading the anchor again answers the same
    if (!kept.anchorRead) {
        kept.anchor = specsAnchor(kept.filename);
        kept.anchorRead = true;
    }
    // Stryker restore ConditionalExpression,BooleanLiteral
    return kept.anchor;
}

export function segmentsOf(file: LintedFile): readonly string[] {
    const kept = answersFor(file);
    kept.segments ??= projectSegments(kept.filename);
    return kept.segments;
}
