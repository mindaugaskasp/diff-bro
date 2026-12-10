import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import type { ClassNode } from '../support/ClassNode.ts'
import { createRule } from '../support/createRule.ts'
import { MAX_OPTIONS_SCHEMA, type MaxOptions } from '../support/maxOptions.ts'

const DEFAULT_MAX = 7
const HIDDEN: readonly (string | undefined)[] = ['private', 'protected']

function isPublicMethod(member: TSESTree.ClassElement): boolean {
  if (member.type !== AST_NODE_TYPES.MethodDefinition || member.kind !== 'method') return false
  if (member.key.type === AST_NODE_TYPES.PrivateIdentifier) return false
  return !HIDDEN.includes(member.accessibility)
}

export const maxPublicMethods = createRule<[MaxOptions], 'tooMany'>({
  meta: {
    type: 'suggestion',
    messages: {
      tooMany: 'This class has {{count}} public methods; the cap is {{max}}. It has two jobs.'
    },
    schema: MAX_OPTIONS_SCHEMA,
    defaultOptions: [{ max: DEFAULT_MAX }]
  },
  create(context, [{ max }]) {
    const check = (node: ClassNode): void => {
      const count = node.body.body.filter(isPublicMethod).length
      if (count > max) context.report({ node, messageId: 'tooMany', data: { count, max } })
    }
    return { ClassDeclaration: check, ClassExpression: check }
  }
})
