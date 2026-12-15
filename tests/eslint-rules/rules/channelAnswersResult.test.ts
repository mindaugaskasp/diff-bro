import { channelAnswersResult } from '../../../eslint-rules/rules/channelAnswersResult.ts'
import { runTypescript } from '../ruleTesters.ts'

const NOT_RESULT = [{ messageId: 'notResult' }]

runTypescript('result-at-boundary', channelAnswersResult, {
  valid: [
    "export const saveEntryChannel = defineChannel({ name: 'vault:save', method: 'saveEntry', request: SaveSchema, response: resultSchema(SavedSchema, ErrorSchema) })",
    'export const other = defineSomethingElse({ response: SavedSchema })'
  ],
  invalid: [
    {
      code: "export const saveEntryChannel = defineChannel({ name: 'vault:save', method: 'saveEntry', request: SaveSchema, response: SavedSchema })",
      errors: NOT_RESULT
    },
    {
      code: "export const saveEntryChannel = defineChannel({ name: 'vault:save', method: 'saveEntry', request: SaveSchema, response: z.object({ ok: z.boolean() }) })",
      errors: NOT_RESULT
    },
    {
      code: "export const saveEntryChannel = defineChannel({ name: 'vault:save', method: 'saveEntry', request: SaveSchema })",
      errors: NOT_RESULT
    },
    { code: 'export const saveEntryChannel = defineChannel(definition)', errors: NOT_RESULT }
  ]
})
