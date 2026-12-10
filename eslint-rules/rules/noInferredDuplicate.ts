import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'
import { placeOf } from '../support/placeOf.ts'

const COMPOSITES: readonly AST_NODE_TYPES[] = [
  AST_NODE_TYPES.TSUnionType,
  AST_NODE_TYPES.TSIntersectionType
]

function isHandWritten(annotation: TSESTree.TypeNode): boolean {
  if (annotation.type === AST_NODE_TYPES.TSTypeLiteral) return true
  if (!COMPOSITES.includes(annotation.type) || !('types' in annotation)) return false
  return annotation.types.some(isHandWritten)
}

export const noInferredDuplicate = createRule({
  meta: {
    type: 'problem',
    messages: {
      handWritten:
        "'{{name}}' is written by hand beside a schema. In a Contract a type is z.infer of its schema, so the two cannot drift."
    },
    schema: []
  },
  create(context) {
    if (placeOf(context.filename)?.layer !== 'Contract') return {}
    const report = (id: TSESTree.Identifier): void => {
      context.report({ node: id, messageId: 'handWritten', data: { name: id.name } })
    }
    const checkAlias = (node: TSESTree.TSTypeAliasDeclaration): void => {
      if (isHandWritten(node.typeAnnotation)) report(node.id)
    }
    const checkInterface = (node: TSESTree.TSInterfaceDeclaration): void => {
      report(node.id)
    }
    return { TSTypeAliasDeclaration: checkAlias, TSInterfaceDeclaration: checkInterface }
  }
})
