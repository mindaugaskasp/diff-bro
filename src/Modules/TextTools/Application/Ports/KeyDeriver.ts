// The scrypt cost as an envelope records it.
export type KdfCost = Readonly<Record<'N' | 'r' | 'p', number>>

export interface KeyDeriver {
  // What everything written from here on is derived at.
  readonly pinnedCost: KdfCost
  // Null for a recorded cost that is malformed or out of bounds, so its file is
  // refused before anything is derived at a cost an attacker chose.
  costFrom(recorded: unknown): KdfCost | null
  deriveKey(passphrase: string, salt: Uint8Array, cost: KdfCost): Promise<Uint8Array>
}
