import type { Grant } from '../Domain/Grant/Grant'

// One request, as the server sees it: who is asking, under which grant, when.
export interface Asking {
  readonly grant: Grant
  // The vault key. Without it the grant is off, so nothing below is reached.
  readonly key: Uint8Array
  readonly now: number
  // Leaves a proposal in the inbox; null when the inbox is full.
  readonly propose: (kind: string, body: Readonly<Record<string, unknown>>) => string | null
}
