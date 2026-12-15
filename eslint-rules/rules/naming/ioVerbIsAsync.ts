import type { Callable } from '../../support/Callable.ts'
import { createRule } from '../../support/createRule.ts'
import { isLedBy } from '../../support/leadingSegment.ts'
import { returnShapeOf } from '../../support/returnShapeOf.ts'
import { onCallable } from '../../support/onCallable.ts'
import { isGivenPort } from '../../support/isGivenPort.ts'
import { type TypeServices, typeServicesOf } from '../../support/typeServicesOf.ts'
import { IO_VERBS, PURE_VERBS } from '../../vocabulary.ts'

type Verdict = 'ioNotAsync' | 'pureIsAsync' | undefined

function hasPort(callable: Callable, services: TypeServices | undefined): boolean {
  return services !== undefined && isGivenPort(callable.node, services)
}

function verdictOf(callable: Callable, services: TypeServices | undefined): Verdict {
  const shape = returnShapeOf(callable.node, { returned: [], services })
  if (isLedBy(callable.name, PURE_VERBS)) return shape.isPromise ? 'pureIsAsync' : undefined
  const isSyncIo = isLedBy(callable.name, IO_VERBS) && !shape.isPromise
  if (!isSyncIo) return undefined
  return hasPort(callable, services) ? undefined : 'ioNotAsync'
}

export const ioVerbIsAsync = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      ioNotAsync:
        "'{{name}}' is named for I/O, so it returns a Promise or is given the port it reads through.",
      pureIsAsync: "'{{name}}' is named for pure work, so it must not return a Promise."
    },
    schema: []
  },
  create(context) {
    const services = typeServicesOf(context)
    return onCallable((callable) => {
      const messageId = verdictOf(callable, services)
      if (!messageId) return
      context.report({ node: callable.nameNode, messageId, data: { name: callable.name } })
    })
  }
})
