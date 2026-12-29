import type { RuleDocs } from '@jterrazz/typescript/rules';

/** invariant: Consumer rules ship in the public catalogue. Self rules run here only. A rule for both audiences needs two rows. */
type RowDocs<Family extends string = string> = Omit<RuleDocs, 'family' | 'name'> & {
    /** invariant: Each enforcement pass gets its own row so findings identify their source. */
    channel:
        | 'checker'
        | 'meta'
        | 'process'
        | 'runtime'
        | 'static'
        | 'toolchain'
        | 'type'
        | 'upstream';
    /** invariant: Authors must explicitly choose `model` when a convention reaches every specification. */
    specification:
        | 'api'
        | 'cli'
        | 'component'
        | 'integration'
        | 'job'
        | 'lint'
        | 'mobile'
        | 'model'
        | 'website';
    family: Family;
    rationale: string;
    /** invariant: The completeness test reads the rule that carries an `upstream` convention in its options. */
    upstream?: string;
    /** invariant: Only a test in its module's `__tests__` counts as `module`. Files in `specs/` belong to the repository suite. */
    reach:
        | 'all'
        | 'component'
        | 'config'
        | 'document'
        | 'ground'
        | 'member'
        | 'module'
        | 'spec'
        | 'specification'
        | 'specs'
        | 'stub'
        | 'tests';
};

export type Row<Family extends string = string> = RowDocs<Family> & {
    /** Unique across the catalogue. */
    name: string;
};
