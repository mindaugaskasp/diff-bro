export interface Arrival {
  readonly sealed: unknown
  readonly fromFp: string
  readonly now: number
  readonly expiresAt?: number | undefined
  // How large it arrived, counted against what its sender may keep waiting.
  readonly bytes?: number | undefined
}

export interface KeptOffer {
  readonly v: 1
  readonly id: string
  readonly fromFp: string
  readonly receivedAt: number
  readonly sealed: unknown
}

// Where received items wait for the user.
export interface OfferInbox {
  isOfferId(id: unknown): id is string
  // The id it was kept under, or why it was not kept.
  keep(arrival: Arrival): { id: string } | { refusal: string }
  offerAt(id: unknown): KeptOffer | null
  offers(): KeptOffer[]
  remove(id: unknown, now: number): void
  removeFrom(fromFp: string, now: number): void
}
