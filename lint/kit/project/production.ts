import { folderChanged, isFile, readFileCached } from '@jterrazz/typescript/rules';
import { dirname, relative, sep } from 'node:path';

import {
    child,
    childList,
    identifierName,
    isNode,
    memberPropertyName,
    stringValue,
} from './ast.js';
import type { AstNode } from './ast.js';
import { importSourceVisitor } from './import-sources.js';
import type { ImportSource } from './import-sources.js';
import {
    isProductionModule,
    materialAt,
    materialNamed,
    SOURCE,
    testPackageOf,
} from './material.js';
import type { MaterialKind } from './material.js';
import { parseProgram } from './module-parser.js';
import { mergeVisitors, pathReferenceVisitor, visitProgram } from './path-references.js';
import { packageRootOf } from './role.js';
import { resolveSpecifier } from './specifiers.js';
import { testSettingsAtSync } from './test-section.js';

export type Reach = {
    kind: MaterialKind;
    through: string[];
    what: string;
};

type Named = { paths: string[]; specifiers: string[] };

function namedIn(module: string, text: string): Named {
    // Stryker disable next-line ArrayDeclaration: a path or a specifier more that names nothing reaches nothing
    const named: Named = { paths: [], specifiers: [] };
    const program = parseProgram(module, text);
    if (!isNode(program)) {
        return named;
    }
    const visitor = mergeVisitors(
        moduleReferenceVisitor(({ source }) => {
            named.specifiers.push(source);
        }),
        pathReferenceVisitor(
            () => module,
            ({ path }) => {
                named.paths.push(path);
            },
        ),
    );
    visitProgram(program, visitor);
    return named;
}

function reachThrough(module: string, seen: Set<string>): Reach | undefined {
    if (seen.has(module)) {
        return undefined;
    }
    seen.add(module);
    const text = readFileCached(module);
    // Stryker disable next-line ConditionalExpression,BlockStatement: a module is walked once it is a file, so its text is there
    if (text === null) {
        return undefined;
    }
    const { paths, specifiers } = namedIn(module, text);
    for (const path of paths) {
        const kind = materialNamed(path);
        if (kind !== undefined) {
            return { kind, through: [module], what: path };
        }
    }
    for (const specifier of specifiers) {
        const reach = reachFrom(module, specifier, seen);
        if (reach !== undefined) {
            return { ...reach, through: [module, ...reach.through] };
        }
    }
    return undefined;
}

function reachFrom(from: string, specifier: string, seen: Set<string>): Reach | undefined {
    const name = testPackageOf(specifier);
    if (name !== undefined) {
        return { kind: 'a test package', through: [], what: name };
    }
    for (const target of resolveSpecifier(from, specifier)) {
        const kind = materialAt(target);
        if (kind !== undefined) {
            return { kind, through: [], what: target };
        }
    }
    for (const target of resolveSpecifier(from, specifier)) {
        // Stryker disable next-line ConditionalExpression,LogicalOperator: a target that is no module source, or no file, names nothing when walked
        if (SOURCE.test(target) && isFile(target) && !isProductionModule(target)) {
            const reach = reachThrough(target, seen);
            if (reach !== undefined) {
                return reach;
            }
        }
    }
    return undefined;
}

export function engineImportsAt(filename: string): ReadonlySet<string> {
    const root = packageRootOf(dirname(filename));
    if (root === undefined) {
        return new Set();
    }
    const file = relative(root, filename).split(sep).join('/');
    const { imports } = testSettingsAtSync(root).production;
    return new Set(Object.keys(imports[file] ?? {}));
}

// outside: per folder: a production module on the way ends the walk, so any module of one folder gets the same answer. A run ends when a file is linted again, a walked module is linted, or a folder's tree listing changes: that is how the editor's host is seen.
const reaches = new Map<string, Reach | undefined>();

const linted = new Set<string>();

const walked = new Set<string>();

export function lintBegins(filename: string): void {
    if (linted.has(filename) || walked.has(filename) || folderChanged(dirname(filename))) {
        reaches.clear();
        // Stryker disable next-line CallExpression: a stale entry only ends the next run's memo early, never late
        linted.clear();
        // Stryker disable next-line CallExpression: a stale entry only ends the next run's memo early, never late
        walked.clear();
    }
    linted.add(filename);
}

export function reachOf(
    from: string,
    specifier: string,
    allowed: ReadonlySet<string> = new Set(),
): Reach | undefined {
    // invariant: check the exact edge before the shared cache. A relay or a fixture can never inherit a direct engine import.
    if (allowed.has(specifier) && testPackageOf(specifier) !== undefined) {
        return undefined;
    }
    const key = JSON.stringify([dirname(from), specifier]);
    if (reaches.has(key)) {
        return reaches.get(key);
    }
    // Stryker disable next-line ArrayDeclaration: the linted file is production, which no walk enters
    const seen = new Set([from]);
    const reach = reachFrom(from, specifier, seen);
    // Stryker disable next-line CallExpression: the linted file counted as walked only ends its run's memo early
    seen.delete(from);
    for (const module of seen) {
        walked.add(module);
    }
    reaches.set(key, reach);
    return reach;
}

function sourceAt(node: AstNode | undefined): ImportSource | undefined {
    const source = stringValue(node);
    if (source === undefined) {
        return undefined;
    }
    // Stryker disable next-line ConditionalExpression,BlockStatement: a source is read from a node, which is there
    if (node === undefined) {
        return undefined;
    }
    // Stryker disable next-line BooleanLiteral: the flag says an import declaration carries the json attribute, and only the rule that reads import declarations looks at it; a reference by `require` is read by rules that ignore it
    return { json: false, node, source };
}

function makesLoader(node: AstNode | undefined): boolean {
    return identifierName(child(node, 'callee')) === 'createRequire';
}

function loadersOf(program: AstNode): Set<string> {
    const names = new Set(['require']);
    for (const statement of childList(program, 'body')) {
        for (const declaration of childList(statement, 'declarations')) {
            const name = identifierName(child(declaration, 'id'));
            if (name !== undefined && makesLoader(child(declaration, 'init'))) {
                names.add(name);
            }
        }
    }
    return names;
}

function isRequireLike(callee: AstNode | undefined, names: ReadonlySet<string>): boolean {
    const resolves = memberPropertyName(callee) === 'resolve';
    const target = resolves ? child(callee, 'object') : callee;
    if (resolves && target?.type === 'MetaProperty') {
        return true;
    }
    const name = identifierName(target);
    return name === undefined ? makesLoader(target) : names.has(name);
}

/** `import type`, `export *`, a type's `import('...')`, `import x = require('...')`, `require.resolve()` and `import.meta.resolve()` included. */
export function moduleReferenceVisitor(
    onReference: (entry: ImportSource) => void,
): Record<string, (node: AstNode) => void> {
    let names = new Set<string>();
    const report = (reference: ImportSource | undefined): void => {
        if (reference !== undefined) {
            onReference(reference);
        }
    };
    return {
        ...importSourceVisitor(onReference),
        CallExpression(node: AstNode) {
            const [first] = childList(node, 'arguments');
            report(isRequireLike(child(node, 'callee'), names) ? sourceAt(first) : undefined);
        },
        Program(node: AstNode) {
            names = loadersOf(node);
        },
        TSExternalModuleReference(node: AstNode) {
            report(sourceAt(child(node, 'expression')));
        },
        TSImportType(node: AstNode) {
            report(sourceAt(child(node, 'source')));
        },
    };
}
