import { mockOf } from '@jterrazz/test';
import type { Context } from '@oxlint/plugins';
import { readFileSync } from 'node:fs';

import { isNode } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { parsedModule } from '../../../kit/project/module-parser.js';
import type { PluginRule } from '../../../kit/project/rule.js';

type Verdict = { data: unknown; end: number; messageId: unknown; start: number };

function childrenOf(node: AstNode): AstNode[] {
    const found: AstNode[] = [];
    for (const [key, value] of Object.entries(node)) {
        if (key === 'parent') {
            continue;
        }
        for (const item of Array.isArray(value) ? value : [value]) {
            if (isNode(item)) {
                found.push(item);
            }
        }
    }
    return found;
}

function visit(node: AstNode, parent: AstNode | null, handlers: Visitor): void {
    node.parent = parent;
    handlers[node.type]?.(node);
    for (const inner of childrenOf(node)) {
        visit(inner, node, handlers);
    }
    handlers[`${node.type}:exit`]?.(node);
}

function sourceOf(file: string) {
    const text = readFileSync(file, 'utf8');
    const { comments, program } = parsedModule(file, text);
    return {
        ast: program,
        getAllComments: () => comments,
        getCommentsInside: (node: AstNode) =>
            comments.filter((comment) => comment.start >= node.start && comment.end <= node.end),
        // outside: only the Oxlint CLI scenarios resolve local references.
        getScope: () => ({ references: [] }),
        text,
    };
}

/** One visitor per rule, handed file after file, as oxlint does with a `createOnce` rule. */
export function session(
    rule: PluginRule,
    id: string,
    options: ReadonlyMap<string, unknown[]>,
): (file: string) => Verdict[] {
    const state: { file: string; source: object; verdicts: Verdict[] } = {
        file: '',
        source: {},
        verdicts: [],
    };
    const context = {
        get filename() {
            return state.file;
        },
        id: `jterrazz/${id}`,
        get options() {
            return options.get(`jterrazz/${id}`) ?? [];
        },
        get physicalFilename() {
            return state.file;
        },
        report(diagnostic: { data?: unknown; messageId?: unknown; node?: AstNode }) {
            state.verdicts.push({
                data: diagnostic.data,
                end: Number(diagnostic.node?.end),
                messageId: diagnostic.messageId,
                start: Number(diagnostic.node?.start),
            });
        },
        get sourceCode() {
            return state.source;
        },
    };
    const host = mockOf<Context>({ deep: false });
    Object.defineProperties(host, Object.getOwnPropertyDescriptors(context));
    const handlers = rule.createOnce(host);
    return (file) => {
        const source = sourceOf(file);
        const program: unknown = source.ast;
        state.file = file;
        state.verdicts = [];
        state.source = source;
        if (isNode(program) && handlers.before?.() !== false) {
            visit(program, null, handlers);
            handlers.after?.();
        }
        return state.verdicts;
    };
}
