import type { EditStep } from './EditStep'
import { oneSidedSteps } from './oneSidedSteps'

const lengthAt = (lengths: Uint32Array, index: number): number => lengths[index] ?? 0

// For every pair of suffixes, the length of their longest common subsequence,
// as one flat table `right.length + 1` wide.
function suffixLengths(left: readonly string[], right: readonly string[]): Uint32Array {
  const width = right.length + 1
  const lengths = new Uint32Array((left.length + 1) * width)
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      const below = lengthAt(lengths, (i + 1) * width + j)
      const beside = lengthAt(lengths, i * width + j + 1)
      const diagonal = lengthAt(lengths, (i + 1) * width + j + 1)
      lengths[i * width + j] = left[i] === right[j] ? diagonal + 1 : Math.max(below, beside)
    }
  }
  return lengths
}

// The classic longest-common-subsequence walk. Where dropping from either side
// would align as much, the left entry goes first.
export function editSteps(left: readonly string[], right: readonly string[]): EditStep[] {
  const lengths = suffixLengths(left, right)
  const width = right.length + 1
  const steps: EditStep[] = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    const below = lengthAt(lengths, (i + 1) * width + j)
    if (left[i] === right[j]) steps.push({ left: i++, right: j++ })
    else if (below >= lengthAt(lengths, i * width + j + 1)) steps.push({ left: i++, right: null })
    else steps.push({ left: null, right: j++ })
  }
  return [
    ...steps,
    ...oneSidedSteps('left', i, left.length),
    ...oneSidedSteps('right', j, right.length)
  ]
}
