import { createRule } from '../../support/createRule.ts'
import { hasLeadingSegment } from '../../support/leadingSegment.ts'
import { onCallable } from '../../support/onCallable.ts'
import { GET_ALLOWLIST } from '../../vocabulary.ts'

export const getIsAllowlisted = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      noisyGet:
        "'{{name}}': drop the get prefix and name the outcome (toolRows), or use read/load/fetch for something that goes to disk, IPC or the OS."
    },
    schema: []
  },
  create(context) {
    return onCallable((callable) => {
      if (!hasLeadingSegment(callable.name, ['get'])) return
      if (GET_ALLOWLIST.includes(callable.name)) return
      context.report({
        node: callable.nameNode,
        messageId: 'noisyGet',
        data: { name: callable.name }
      })
    })
  }
})
