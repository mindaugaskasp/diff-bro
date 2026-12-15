import { createRule } from '../../support/createRule.ts'
import { nameSegments } from '../../support/nameSegments.ts'
import { onCallable } from '../../support/onCallable.ts'
import { BARE_MODIFIERS, PARTICIPLE_LOOKALIKES } from '../../vocabulary.ts'

const SHORTEST_PARTICIPLE = 4

function isParticiple(word: string): boolean {
  if (word.length < SHORTEST_PARTICIPLE || !word.endsWith('ed')) return false
  return !PARTICIPLE_LOOKALIKES.includes(word)
}

function isBareModifier(name: string): boolean {
  const [word, ...rest] = nameSegments(name)
  if (word === undefined || rest.length > 0) return false
  return BARE_MODIFIERS.includes(word) || isParticiple(word)
}

export const noBareModifier = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      bareModifier:
        "'{{name}}' is an adjective or past participle alone. Name the question (isX), the work (sortRows) or the outcome (sortedRows)."
    },
    schema: []
  },
  create(context) {
    return onCallable((callable) => {
      if (!isBareModifier(callable.name)) return
      context.report({
        node: callable.nameNode,
        messageId: 'bareModifier',
        data: { name: callable.name }
      })
    })
  }
})
