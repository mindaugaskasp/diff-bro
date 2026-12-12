import { z } from '../../../Shared/Kernel/z'

// The file format's own names.
export const BoxSchema = z.object({ iv: z.string(), ['data']: z.string() })
