import type { SuffixTable } from './SuffixTable'

// One flat table `right.length` wide, with no row or column for the empty suffix.
export function suffixTableOf(left: readonly string[], right: readonly string[]): SuffixTable {
  const width = right.length
  const lengths = new Uint32Array(left.length * width)
  // Past the last row or column a suffix is empty, so it shares nothing.
  const lengthAt = (row: number, column: number): number =>
    column >= width ? 0 : (lengths[row * width + column] ?? 0)
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = width - 1; j >= 0; j--) {
      const longer = Math.max(lengthAt(i + 1, j), lengthAt(i, j + 1))
      lengths[i * width + j] = left[i] === right[j] ? lengthAt(i + 1, j + 1) + 1 : longer
    }
  }
  return { left, right, lengthAt }
}
