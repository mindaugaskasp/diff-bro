import { createRule } from '../../support/createRule.ts'
import { isLedBy } from '../../support/leadingSegment.ts'
import { returnShapeOf } from '../../support/returnShapeOf.ts'
import { trackReturns } from '../../support/trackReturns.ts'
import { typeServicesOf } from '../../support/typeServicesOf.ts'
import { MUTATOR_PREFIXES } from '../../vocabulary.ts'

export const mutatorReturnsNothing = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      returnsValue:
        "'{{name}}' is named as a mutator, so it returns void, Promise<void> or a Result. Expose the value through its own reader."
    },
    schema: []
  },
  create(context) {
    const services = typeServicesOf(context)
    return trackReturns(({ callable, returned }) => {
      if (!callable?.isMethod || !isLedBy(callable.name, MUTATOR_PREFIXES)) return
      const shape = returnShapeOf(callable.node, { returned, services })
      if (shape.isNothing || shape.isResult) return
      context.report({
        node: callable.nameNode,
        messageId: 'returnsValue',
        data: { name: callable.name }
      })
    })
  }
})
