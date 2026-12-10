import type { TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'
import { MAX_OPTIONS_SCHEMA, type MaxOptions } from '../support/maxOptions.ts'

const DEFAULT_MAX = 4

export const maxConstructorDependencies = createRule<[MaxOptions], 'tooMany'>({
  meta: {
    type: 'suggestion',
    messages: {
      tooMany: 'This constructor takes {{count}} dependencies; the cap is {{max}}. Split the class.'
    },
    schema: MAX_OPTIONS_SCHEMA,
    defaultOptions: [{ max: DEFAULT_MAX }]
  },
  create(context, [{ max }]) {
    const check = (node: TSESTree.MethodDefinition): void => {
      const count = node.value.params.length
      if (count > max) context.report({ node, messageId: 'tooMany', data: { count, max } })
    }
    return { 'MethodDefinition[kind="constructor"]': check }
  }
})
