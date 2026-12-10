import { createRule } from '../../support/createRule.ts'
import { hasLeadingSegment } from '../../support/leadingSegment.ts'
import { returnShapeOf } from '../../support/returnShapeOf.ts'
import { trackReturns } from '../../support/trackReturns.ts'
import { typeServicesOf } from '../../support/typeServicesOf.ts'
import { QUESTION_PREFIXES } from '../../vocabulary.ts'

export const predicateReadsAsQuestion = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      notQuestion: `'{{name}}' returns a boolean, so its name must ask a question: ${QUESTION_PREFIXES.join(', ')}.`
    },
    schema: []
  },
  create(context) {
    const services = typeServicesOf(context)
    return trackReturns(({ callable, returned }) => {
      if (!callable || hasLeadingSegment(callable.name, QUESTION_PREFIXES)) return
      if (!returnShapeOf(callable.node, { returned, services }).isBoolean) return
      context.report({
        node: callable.nameNode,
        messageId: 'notQuestion',
        data: { name: callable.name }
      })
    })
  }
})
