import type { Grant } from '../../Domain/Grant/Grant'

// The grant as it is kept on disk, with the mark that proves the app wrote it.
export type GrantRecord = Readonly<Record<string, unknown>>

// A grant is signed under the vault key: a plain settings flag would let any
// process that can write the file turn the connection on.
export interface GrantSeal {
  sign(key: Uint8Array, grant: Grant, signedAt: number): GrantRecord
  // Off for a record that is missing, malformed, edited or signed under another key.
  verify(key: Uint8Array, record: unknown): Grant
}
