import type { WrappedKey } from './WrappedKey.ts'

// A .diffbro file, under the file format's own names: a signed envelope
// sealed under a random content key, which is wrapped for each recipient.
export interface SealedFile {
  readonly format: string
  readonly to: string[]
  readonly epk: string
  readonly keys: WrappedKey[]
  readonly iv: string
  readonly tag: string
  readonly ciphertext: string
}
