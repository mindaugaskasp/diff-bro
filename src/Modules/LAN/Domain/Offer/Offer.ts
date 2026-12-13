import type { SharedEntry } from './SharedEntry'

// What a sealed file opened to: the entry, and who sealed it.
export interface Opened {
  readonly entry: SharedEntry
  // The name the user gave the sender.
  readonly from: string
  readonly fp: string
}

// Something received that waits for the user, by what it is and who sent it:
// never its contents.
export interface OfferSummary {
  readonly id: string
  readonly kind: string
  readonly name: string
  readonly from: string
  readonly fp: string
  readonly receivedAt: number
  readonly expiresAt: number
}
