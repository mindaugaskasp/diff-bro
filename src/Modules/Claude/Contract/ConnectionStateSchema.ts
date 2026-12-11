import { z } from '../../../Shared/Kernel/z'

export const ConnectionStateSchema = z.object({
  isEnabled: z.boolean(),
  scopes: z.object({
    snippets: z.boolean(),
    diffs: z.boolean(),
    compare: z.boolean(),
    proposeSnippets: z.boolean(),
    proposeDiffs: z.boolean()
  }),
  hasKeyError: z.boolean(),
  setup: z.object({ cli: z.string(), desktopJson: z.string() })
})
