import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'

const DEFINE = 'defineChannel'
const SCHEMA_FACTORY = 'resultSchema'

function isNamed(key: TSESTree.Node, name: string): boolean {
  return key.type === AST_NODE_TYPES.Identifier && key.name === name
}

function responseOf(definition: TSESTree.Node | undefined): TSESTree.Node | undefined {
  if (definition?.type !== AST_NODE_TYPES.ObjectExpression) return undefined
  return definition.properties.find(
    (property) => property.type === AST_NODE_TYPES.Property && isNamed(property.key, 'response')
  )
}

function isResultProperty(node: TSESTree.Node | undefined): boolean {
  if (node?.type !== AST_NODE_TYPES.Property) return false
  const answer = node.value
  return answer.type === AST_NODE_TYPES.CallExpression && isNamed(answer.callee, SCHEMA_FACTORY)
}

export const channelAnswersResult = createRule({
  meta: {
    type: 'problem',
    messages: {
      notResult:
        'A channel answers with a Result: write `response: resultSchema(value, error)` so success and failure are both in the schema.'
    },
    schema: []
  },
  create(context) {
    const check = (node: TSESTree.CallExpression): void => {
      if (!isNamed(node.callee, DEFINE)) return
      const response = responseOf(node.arguments.at(0))
      if (isResultProperty(response)) return
      context.report({ node: response ?? node, messageId: 'notResult' })
    }
    return { CallExpression: check }
  }
})
