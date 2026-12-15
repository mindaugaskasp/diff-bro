import type { EditStep } from './EditStep'
import { oneSidedSteps } from './oneSidedSteps'

// The fallback when the alignment table would be too large: entry against entry.
export function positionalSteps<TEntry>(
  left: readonly TEntry[],
  right: readonly TEntry[],
  textOf: (entry: TEntry) => string
): EditStep<TEntry>[] {
  const shared = Math.min(left.length, right.length)
  const steps = left.slice(0, shared).flatMap((entry, index) =>
    right.slice(index, index + 1).flatMap((other): EditStep<TEntry>[] =>
      textOf(entry) === textOf(other)
        ? [{ left: entry, right: other }]
        : [
            { left: entry, right: null },
            { left: null, right: other }
          ]
    )
  )
  return [
    ...steps,
    ...oneSidedSteps('left', left.slice(shared)),
    ...oneSidedSteps('right', right.slice(shared))
  ]
}
