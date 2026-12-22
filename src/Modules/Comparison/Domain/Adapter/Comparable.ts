// What a viewer compares: its kind, and what that kind carries.
export interface Comparable {
  readonly kind: string
  readonly [carried: string]: unknown
}
