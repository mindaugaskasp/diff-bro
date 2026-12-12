import type { KeyMaterial } from '../../../../Shared/Kernel/KeyMaterial'
import type { Box } from '../../Domain/Box'

export interface Cipher {
  seal(key: KeyMaterial, plaintext: string, bound: string): Box
  // Null when the box, the key or the bound text is not what it was sealed with.
  open(key: KeyMaterial, box: Box, bound: string): string | null
}
