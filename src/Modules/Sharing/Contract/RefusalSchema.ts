import { z } from '../../../Shared/Kernel/z'

// Why a sealed file was not opened. It names the sender when their key is
// trusted, and the key itself when it is not.
export const RefusalSchema = z.union([
  z.string(),
  z.object({ code: z.string(), from: z.string().optional(), signer: z.string().optional() })
])
