import type { TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'
import { placeOf } from '../support/placeOf.ts'

const KEY_TYPE = 'KeyMaterial'

export const noKeyMaterialInContract = createRule({
  meta: {
    type: 'problem',
    messages: {
      keyInContract:
        'KeyMaterial may not appear in a Contract: a key never crosses the IPC boundary (hard rule 4).'
    },
    schema: []
  },
  create(context) {
    if (placeOf(context.filename)?.layer !== 'Contract') return {}
    const check = (node: TSESTree.Node): void => {
      context.report({ node, messageId: 'keyInContract' })
    }
    return {
      [`ImportSpecifier[imported.name="${KEY_TYPE}"]`]: check,
      [`TSTypeReference > Identifier[name="${KEY_TYPE}"]`]: check
    }
  }
})
