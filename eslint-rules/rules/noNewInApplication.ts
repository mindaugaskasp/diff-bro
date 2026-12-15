import { AST_NODE_TYPES, ASTUtils, type TSESLint, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'
import { importSourceOf } from '../support/importSourceOf.ts'
import { placeOf } from '../support/placeOf.ts'

const DOMAIN_LAYER = /(^|\/)Domain\//

function isDeclaredHere(name: string, scope: TSESLint.Scope.Scope): boolean {
  return (ASTUtils.findVariable(scope, name)?.defs.length ?? 0) > 0
}

// A Domain value, an error, or a built-in such as Map: none is a collaborator.
function isPlainValue(callee: TSESTree.Identifier, scope: TSESLint.Scope.Scope): boolean {
  if (callee.name.endsWith('Error')) return true
  const source = importSourceOf(callee.name, scope)
  if (source !== undefined) return DOMAIN_LAYER.test(source)
  return !isDeclaredHere(callee.name, scope)
}

export const noNewInApplication = createRule({
  meta: {
    type: 'problem',
    messages: {
      constructed:
        "'new {{name}}' builds a collaborator inside Application. Take it through the constructor; only Domain values and errors are constructed here."
    },
    schema: []
  },
  create(context) {
    if (placeOf(context.filename)?.layer !== 'Application') return {}
    const check = (node: TSESTree.NewExpression): void => {
      const callee = node.callee
      if (callee.type !== AST_NODE_TYPES.Identifier) {
        context.report({
          node,
          messageId: 'constructed',
          data: { name: context.sourceCode.getText(callee) }
        })
        return
      }
      if (isPlainValue(callee, context.sourceCode.getScope(node))) return
      context.report({ node, messageId: 'constructed', data: { name: callee.name } })
    }
    return { NewExpression: check }
  }
})
