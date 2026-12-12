import { z } from '../../../Shared/Kernel/z'

// Names and fingerprints only: a window never sees an address or a port.
export const LanStateSchema = z.object({
  isEnabled: z.boolean(),
  isVisible: z.boolean(),
  hasPopups: z.boolean(),
  silencedUntil: z.number(),
  name: z.string(),
  isOnline: z.boolean(),
  peers: z.array(
    z.object({
      fp: z.string(),
      name: z.string(),
      version: z.number().optional(),
      isTrusted: z.boolean()
    })
  )
})
