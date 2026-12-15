import type { KdfCost } from '../../../../Shared/Ports/KeyDeriver'

// Snippets sealed under a passphrase, under the file format's own names. The
// cost travels in the file, so one still opens after the pin changes.
export interface SnippetFile {
  readonly format: string
  readonly kdf: KdfCost
  readonly salt: string
  readonly iv: string
  readonly tag: string
  readonly ciphertext: string
}
