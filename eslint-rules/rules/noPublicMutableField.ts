import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'

const HIDDEN: readonly (string | undefined)[] = ['private', 'protected']

function isExposedField(field: TSESTree.PropertyDefinition): boolean {
  if (field.key.type === AST_NODE_TYPES.PrivateIdentifier) return false
  return !field.readonly && !HIDDEN.includes(field.accessibility)
}

export const noPublicMutableField = createRule({
  meta: {
    type: 'problem',
    messages: {
      mutable: 'A public field is readonly. State changes only through methods.'
    },
    schema: []
  },
  create(context) {
    const checkField = (node: TSESTree.PropertyDefinition): void => {
      if (isExposedField(node)) context.report({ node, messageId: 'mutable' })
    }
    const checkParameter = (node: TSESTree.TSParameterProperty): void => {
      const isExposed = !node.readonly && !HIDDEN.includes(node.accessibility)
      if (isExposed) context.report({ node, messageId: 'mutable' })
    }
    return { PropertyDefinition: checkField, TSParameterProperty: checkParameter }
  }
})
