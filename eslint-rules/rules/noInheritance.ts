import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import type { ClassNode } from '../support/ClassNode.ts'
import { createRule } from '../support/createRule.ts'
import { isAbstractRootInScope, isAbstractRootTyped } from '../support/isAbstractRootIn.ts'
import { typeServicesOf } from '../support/typeServicesOf.ts'

export const noInheritance = createRule({
  meta: {
    type: 'problem',
    messages: {
      inherits:
        'A class extends only Error or an abstract class that itself extends nothing but Error. Compose instead.'
    },
    schema: []
  },
  create(context) {
    const services = typeServicesOf(context)
    const isAllowed = (parent: TSESTree.Expression, node: ClassNode): boolean => {
      if (parent.type !== AST_NODE_TYPES.Identifier) return false
      if (parent.name === 'Error') return true
      if (services) return isAbstractRootTyped(parent, services)
      return isAbstractRootInScope(parent, context.sourceCode.getScope(node))
    }
    const check = (node: ClassNode): void => {
      const parent = node.superClass
      if (parent && !isAllowed(parent, node))
        context.report({ node: parent, messageId: 'inherits' })
    }
    return { ClassDeclaration: check, ClassExpression: check }
  }
})
