interface Step {
  readonly index: number
  readonly delta: 1 | -1
  readonly total: number
}

// Past either end it comes round to the other.
export function steppedIndex({ index, delta, total }: Step): number {
  return total > 0 ? (index + delta + total) % total : 0
}
