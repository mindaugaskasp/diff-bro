import type { Result } from '../../../../Shared/Kernel/Result'
import type { Box } from './Box'

// Sealing with the vault key, which is main's: a window never holds it.
export interface Cipher {
  readonly seal: (text: string, bound: string) => Promise<Result<Box, string>>
  // Null is a box that does not open; an error is the key or the request.
  readonly open: (box: Box, bound: string) => Promise<Result<string | null, string>>
}
