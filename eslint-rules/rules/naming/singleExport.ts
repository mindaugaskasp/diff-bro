import type { TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../../support/createRule.ts'
import { exportsOf } from '../../support/exportsOf.ts'
import { placeOf } from '../../support/placeOf.ts'
import { stemOf } from '../../support/stemOf.ts'

const SURFACES: readonly string[] = ['index', 'renderer']

export const singleExport = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      several:
        "'{{name}}' is a second runtime export. A module file exports one thing; types that describe it may travel with it."
    },
    schema: []
  },
  create(context) {
    const isModuleFile = context.filename.includes('/src/Modules/') || placeOf(context.filename)
    if (!isModuleFile || SURFACES.includes(stemOf(context.filename))) return {}
    const check = (program: TSESTree.Program): void => {
      const [, ...extras] = exportsOf(program).filter((exported) => exported.kind !== 'type')
      for (const extra of extras) {
        context.report({ node: extra.node, messageId: 'several', data: { name: extra.name } })
      }
    }
    return { Program: check }
  }
})
