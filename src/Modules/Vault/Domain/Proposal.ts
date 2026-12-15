// Something Claude proposed, waiting for the person to keep or discard it.
export interface Proposal {
  readonly id: string
  readonly kind: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly body: Readonly<Record<string, unknown>>
}
