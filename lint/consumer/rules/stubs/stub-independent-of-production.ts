import { defineRule, isFile, readAt, rowNamed } from '@jterrazz/typescript/rules';
import type { Context } from '@oxlint/plugins';

import { CATALOGUE_CHAPTER } from '../../../kit/catalogue/chapter.js';
import { child, childList, stringField } from '../../../kit/project/ast.js';
import type { AstNode, Visitor } from '../../../kit/project/ast.js';
import { identityOf } from '../../../kit/project/linted-file.js';
import { isProductionModule, testPackageOf } from '../../../kit/project/material.js';
import { moduleReferenceVisitor } from '../../../kit/project/production.js';
import { resolveSpecifier } from '../../../kit/project/specifiers.js';
import { consumerRows } from '../../catalogue/manifest.js';

const row = rowNamed(consumerRows, 'stub-independent-of-production');

function typeOnly(node: AstNode | undefined) {
    return stringField(node, 'importKind') === 'type' || stringField(node, 'exportKind') === 'type';
}

function suppliesType(source: AstNode) {
    const declaration = child(source, 'parent');
    if (declaration?.type === 'TSExternalModuleReference') {
        return typeOnly(child(declaration, 'parent'));
    }
    const names = childList(declaration, 'specifiers');
    return (
        declaration?.type === 'TSImportType' ||
        typeOnly(declaration) ||
        (names.length > 0 && names.every(typeOnly))
    );
}

export const stubIndependentOfProduction = defineRule(
    {
        docs: row,
        messages: {
            coupled: {
                found: 'a stub imports a runtime value from "{{source}}"',
                fix: 'state the external contract in the stub or its fixtures and import only the type',
            },
        },
        read: readAt(row, CATALOGUE_CHAPTER),
        type: 'problem',
    },
    {
        createOnce(context: Context): Visitor {
            return {
                ...moduleReferenceVisitor(({ node, source }) => {
                    if (suppliesType(node) || testPackageOf(source) !== undefined) {
                        return;
                    }
                    const targets = resolveSpecifier(context.physicalFilename, source);
                    if (targets.some((target) => isFile(target) && isProductionModule(target))) {
                        context.report({ node, messageId: 'coupled', data: { source } });
                    }
                }),
                before() {
                    const { inSpecs, role } = identityOf(context);
                    return inSpecs && role === 'stub';
                },
            };
        },
    },
);
