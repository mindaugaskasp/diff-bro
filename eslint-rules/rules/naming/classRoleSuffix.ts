import type { ClassNode } from '../../support/ClassNode.ts'
import { createRule } from '../../support/createRule.ts'
import { placeOf } from '../../support/placeOf.ts'
import { roleSuffixOf } from '../../support/roleSuffixOf.ts'
import { ROLE_SUFFIXES } from '../../vocabulary.ts'

const FREE_LAYER = 'Domain'

export const classRoleSuffix = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      missing: `'{{name}}' needs a role suffix (${Object.keys(ROLE_SUFFIXES).join(', ')}); only a Domain class may go without one.`,
      misplaced: "'{{name}}' is a {{suffix}}, which belongs in {{homes}}, not in {{layer}}."
    },
    schema: []
  },
  create(context) {
    const place = placeOf(context.filename)
    if (!place) return {}
    const check = (node: ClassNode): void => {
      if (!node.id) return
      const name = node.id.name
      const suffix = roleSuffixOf(name)
      if (!suffix) {
        if (place.layer !== FREE_LAYER)
          context.report({ node: node.id, messageId: 'missing', data: { name } })
        return
      }
      const homes: readonly string[] = ROLE_SUFFIXES[suffix]
      if (homes.includes(place.layer)) return
      const details = { name, suffix, homes: homes.join(' or '), layer: place.layer }
      context.report({ node: node.id, messageId: 'misplaced', data: details })
    }
    return { ClassDeclaration: check, ClassExpression: check }
  }
})
