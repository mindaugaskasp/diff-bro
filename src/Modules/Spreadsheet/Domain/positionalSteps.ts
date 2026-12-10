import type { EditStep } from './EditStep'
import { oneSidedSteps } from './oneSidedSteps'

// The fallback when the alignment table would be too large: entry against entry.
export function positionalSteps(left: readonly string[], right: readonly string[]): EditStep[] {
  const shared = Math.min(left.length, right.length)
  const steps: EditStep[] = []
  for (let index = 0; index < shared; index++) {
    if (left[index] === right[index]) steps.push({ left: index, right: index })
    else steps.push({ left: index, right: null }, { left: null, right: index })
  }
  return [
    ...steps,
    ...oneSidedSteps('left', shared, left.length),
    ...oneSidedSteps('right', shared, right.length)
  ]
}
