import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'

type BodiedFunction =
  TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression

const SMALLEST_WRAPPED_BODY = 2

function enclosingIfOf(node: BodiedFunction): TSESTree.IfStatement | undefined {
  if (node.body.type !== AST_NODE_TYPES.BlockStatement) return undefined
  const [only, ...rest] = node.body.body
  if (only?.type !== AST_NODE_TYPES.IfStatement || rest.length > 0) return undefined
  return only.alternate === null ? only : undefined
}

function isWorthInverting(enclosing: TSESTree.IfStatement): boolean {
  if (enclosing.consequent.type !== AST_NODE_TYPES.BlockStatement) return false
  return enclosing.consequent.body.length >= SMALLEST_WRAPPED_BODY
}

export const preferGuardClause = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      wrapped: 'The whole body is one if. Return early on the opposite condition instead.'
    },
    schema: []
  },
  create(context) {
    const check = (node: BodiedFunction): void => {
      const enclosing = enclosingIfOf(node)
      if (enclosing && isWorthInverting(enclosing)) {
        context.report({ node: enclosing, messageId: 'wrapped' })
      }
    }
    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check
    }
  }
})
