import { z } from '../../../Shared/Kernel/z'

const LanguageStatusSchema = z.object({
  isEnabled: z.boolean(),
  path: z.string().nullable(),
  version: z.string().nullable(),
  stopAfterMinutes: z.number(),
  candidates: z.array(z.object({ path: z.string(), version: z.string() })).readonly()
})

// What the window may see of each language: never whether the warning was answered.
export const StatusSchema = z.object({
  php: LanguageStatusSchema,
  python: LanguageStatusSchema,
  curl: LanguageStatusSchema
})
