import type { Region } from './AlignmentPart'
import type { LineMatcher } from './lineMatcher'

// The longest common subsequence of a region's two sides, as the table of
// its suffixes: cell (row, column) holds the length from there to the end.
// One row wider and taller than the region, so the far edges read as zero.
export function lcsTable(isSame: LineMatcher, region: Region): Uint32Array {
  const rows = region.leftEnd - region.leftStart
  const columns = region.rightEnd - region.rightStart
  const width = columns + 1
  const table = new Uint32Array((rows + 1) * width)
  const cell = (index: number): number => Number(table[index])
  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = columns - 1; column >= 0; column -= 1) {
      const [here, below] = [row * width + column, (row + 1) * width + column]
      table[here] = isSame(region.leftStart + row, region.rightStart + column)
        ? cell(below + 1) + 1
        : Math.max(cell(below), cell(here + 1))
    }
  }
  return table
}
