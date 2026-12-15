import { AST_NODE_TYPES, ASTUtils, type TSESLint, type TSESTree } from '@typescript-eslint/utils'

// Where a name was imported from, or undefined when it was not imported.
export function importSourceOf(name: string, scope: TSESLint.Scope.Scope): string | undefined {
  const definition = ASTUtils.findVariable(scope, name)?.defs.at(0)
  const declaration: TSESTree.Node | undefined = definition?.parent ?? undefined
  return declaration?.type === AST_NODE_TYPES.ImportDeclaration
    ? declaration.source.value
    : undefined
}
