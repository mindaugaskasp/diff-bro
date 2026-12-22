// A diff to be kept, with the times it is bound to.
export interface Arrival {
  readonly name: string
  readonly payload: unknown
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly from: string | null
  readonly tags?: readonly unknown[] | undefined
  // A restore is not something the person just made.
  readonly isMarked?: boolean | undefined
}
