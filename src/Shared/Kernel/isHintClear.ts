interface Measured {
  readonly typedWidth: number
  readonly hintWidth: number
  readonly fieldWidth: number
  readonly inset: number
  readonly gap: number
}

// Whether a hint pinned to the end of a field clears what is typed in it.
export function isHintClear(measured: Measured): boolean {
  const { typedWidth, hintWidth, fieldWidth, inset, gap } = measured
  return inset + typedWidth + gap + hintWidth + inset <= fieldWidth
}
