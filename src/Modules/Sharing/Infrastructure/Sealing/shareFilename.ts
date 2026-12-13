import { createHash } from 'node:crypto'

const HEX_DIGITS = 32

// From the authenticated ciphertext: it says nothing of the diff, and lets an
// opener notice a renamed file. The person only chooses where it is written.
export function shareFilename(file: { readonly ciphertext?: unknown }): string {
  const digest = createHash('sha256').update(String(file.ciphertext)).digest('hex')
  return `${digest.slice(0, HEX_DIGITS)}.diffbro`
}
