import type { ShareRecord } from './ShareRecord'

// A saved diff as the store file holds it, under the file's own names. Only
// its content is sealed; the rest is plain so a row can be drawn without the
// key. The sealed box is bound to the id, both times and the sender.
export interface SavedDiff {
  readonly id: string
  name: string
  readonly createdAt: number
  // Null for a diff that is kept until it is deleted.
  expiresAt: number | null
  // Who sent it, for one that was received.
  readonly from: string | null
  order: number
  // The compared files' format, so a row shows its icon without the key.
  format: string | null
  ['favorite']: boolean
  tags: string[]
  // Never sent: it is a list of who else something went to.
  sharedTo: ShareRecord[]
  iv: string
  ['data']: string
}
