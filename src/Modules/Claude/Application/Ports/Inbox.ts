type Fields = Readonly<Record<string, unknown>>

export interface Proposal {
  readonly id: string
  readonly kind: string
  readonly createdAt: number
  readonly expiresAt: number
  // What Claude proposed, sealed on disk until the user opens it.
  readonly body: Fields
}

// What a proposal shows before it is opened: never its body.
export interface Summary {
  readonly id: string
  readonly kind: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly name: string
  readonly note: string
  readonly language: string | null
  readonly tags: string[]
}

// Where proposals wait for the user. The server only adds; the app only removes.
export interface Inbox {
  // Answers with the new proposal's id, or null when the inbox is full.
  propose(key: Uint8Array, proposal: { kind: string; body: Fields; now: number }): string | null
  // Oldest first.
  proposals(key: Uint8Array, now: number): Proposal[]
  proposal(key: Uint8Array, id: string, now: number): Proposal | null
  // False for an id that is not a proposal's place: nothing else is ever removed.
  isDiscarded(id: string): boolean
  summary(proposal: Proposal): Summary
}
