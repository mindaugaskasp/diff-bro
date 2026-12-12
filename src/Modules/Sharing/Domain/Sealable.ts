// A diff as main signs and seals it.
export interface Sealable {
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly snapshot: unknown
  readonly tags: string[]
}
