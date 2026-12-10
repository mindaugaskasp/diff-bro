import type { ClassNode } from '../support/ClassNode.ts'
import { createRule } from '../support/createRule.ts'
import { MAX_OPTIONS_SCHEMA, type MaxOptions } from '../support/maxOptions.ts'

const DEFAULT_MAX = 150

export const maxClassLines = createRule<[MaxOptions], 'tooLong'>({
  meta: {
    type: 'suggestion',
    messages: { tooLong: 'This class is {{lines}} lines; the cap is {{max}}. Split it.' },
    schema: MAX_OPTIONS_SCHEMA,
    defaultOptions: [{ max: DEFAULT_MAX }]
  },
  create(context, [{ max }]) {
    const check = (node: ClassNode): void => {
      const lines = node.loc.end.line - node.loc.start.line + 1
      if (lines > max) context.report({ node, messageId: 'tooLong', data: { lines, max } })
    }
    return { ClassDeclaration: check, ClassExpression: check }
  }
})
