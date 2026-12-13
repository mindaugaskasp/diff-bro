// A line's 64-bit digest, in two unsigned 32-bit lanes. A 32-bit digest
// collides within a few million lines, and a collision here reads as "these
// two lines are identical": a wrong diff.
export interface Digest {
  readonly high: number
  readonly low: number
}
