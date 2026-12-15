import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'

type ExportKind = 'type' | 'function' | 'class' | 'constant'

export interface NamedExport {
  readonly name: string
  readonly kind: ExportKind
  readonly node: TSESTree.Node
}

const TYPE_DECLARATIONS: readonly AST_NODE_TYPES[] = [
  AST_NODE_TYPES.TSInterfaceDeclaration,
  AST_NODE_TYPES.TSTypeAliasDeclaration
]

const FUNCTION_VALUES: readonly AST_NODE_TYPES[] = [
  AST_NODE_TYPES.ArrowFunctionExpression,
  AST_NODE_TYPES.FunctionExpression
]

function variableExports(declaration: TSESTree.VariableDeclaration): NamedExport[] {
  return declaration.declarations.flatMap((declarator) => {
    if (declarator.id.type !== AST_NODE_TYPES.Identifier) return []
    const isFunction = declarator.init !== null && FUNCTION_VALUES.includes(declarator.init.type)
    return [
      { name: declarator.id.name, kind: isFunction ? 'function' : 'constant', node: declarator.id }
    ]
  })
}

function declaredKindOf(declaration: TSESTree.Node): ExportKind | undefined {
  if (TYPE_DECLARATIONS.includes(declaration.type)) return 'type'
  if (declaration.type === AST_NODE_TYPES.ClassDeclaration) return 'class'
  return declaration.type === AST_NODE_TYPES.FunctionDeclaration ? 'function' : undefined
}

function declarationExports(declaration: TSESTree.NamedExportDeclarations): NamedExport[] {
  if (declaration.type === AST_NODE_TYPES.VariableDeclaration) return variableExports(declaration)
  const kind = declaredKindOf(declaration)
  const id = 'id' in declaration ? declaration.id : null
  if (!kind || id?.type !== AST_NODE_TYPES.Identifier) return []
  return [{ name: id.name, kind, node: id }]
}

function specifierExports(statement: TSESTree.ExportNamedDeclaration): NamedExport[] {
  return statement.specifiers.flatMap((specifier) => {
    if (specifier.exported.type !== AST_NODE_TYPES.Identifier) return []
    const isType = statement.exportKind === 'type' || specifier.exportKind === 'type'
    return [{ name: specifier.exported.name, kind: isType ? 'type' : 'constant', node: specifier }]
  })
}

// Every named export of a module. A default export has no name to hold a file to.
export function exportsOf(program: TSESTree.Program): NamedExport[] {
  return program.body.flatMap((statement) => {
    if (statement.type !== AST_NODE_TYPES.ExportNamedDeclaration) return []
    return statement.declaration
      ? declarationExports(statement.declaration)
      : specifierExports(statement)
  })
}
