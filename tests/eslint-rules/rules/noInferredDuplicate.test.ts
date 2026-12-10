import { noInferredDuplicate } from '../../../eslint-rules/rules/noInferredDuplicate.ts'
import { runTypescript } from '../ruleTesters.ts'

const CONTRACT_FILE = 'src/Modules/Vault/Contract/SavedEntrySchema.ts'
const HAND_WRITTEN = [{ messageId: 'handWritten' }]

runTypescript('no-inferred-duplicate', noInferredDuplicate, {
  valid: [
    { code: 'export type SavedEntry = z.infer<typeof SavedEntrySchema>', filename: CONTRACT_FILE },
    {
      code: 'export type SaveRequest = z.input<typeof SaveRequestSchema>',
      filename: CONTRACT_FILE
    },
    { code: "export type ErrorCode = 'locked' | 'missing'", filename: CONTRACT_FILE },
    {
      code: 'export interface SavedEntry { readonly name: string }',
      filename: 'src/Modules/Vault/Domain/SavedEntry.ts'
    }
  ],
  invalid: [
    {
      code: 'export type SavedEntry = { readonly name: string }',
      filename: CONTRACT_FILE,
      errors: HAND_WRITTEN
    },
    {
      code: 'export interface SavedEntry { readonly name: string }',
      filename: CONTRACT_FILE,
      errors: HAND_WRITTEN
    },
    {
      code: 'export type Outcome = z.infer<typeof OkSchema> | { readonly error: string }',
      filename: CONTRACT_FILE,
      errors: HAND_WRITTEN
    }
  ]
})
