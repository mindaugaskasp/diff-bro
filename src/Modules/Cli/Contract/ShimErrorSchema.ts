import { z } from '../../../Shared/Kernel/z'

// A file at the target that this app did not write is never replaced or removed.
export const ShimErrorSchema = z.enum(['foreign-file', 'write-failed'])
