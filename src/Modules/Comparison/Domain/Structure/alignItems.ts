import { canonicalForm } from './canonicalForm'

interface Aligned {
  readonly left: readonly string[]
  readonly right: readonly string[]
  // One row of cells for each left position, each as wide as the right
  // side and one more.
  readonly width: number
  readonly table: Uint32Array
}

const cellAt = (table: Uint32Array, index: number): number => Number(table[index])

// The longest common run of members, counted from each pair of positions
// to the end.
function lcsTable(left: readonly string[], right: readonly string[]): Uint32Array {
  const width = right.length + 1
  const table = new Uint32Array((left.length + 1) * width)
  for (let row = left.length - 1; row >= 0; row -= 1) {
    for (let column = right.length - 1; column >= 0; column -= 1) {
      const [here, below] = [row * width + column, (row + 1) * width + column]
      const kept = Math.max(cellAt(table, below), cellAt(table, here + 1))
      table[here] = left[row] === right[column] ? cellAt(table, below + 1) + 1 : kept
    }
  }
  return table
}

// Which side moves on: 0 both, a match; -1 the left alone; 1 the right.
function stepAt(aligned: Aligned, row: number, column: number): number {
  const { left, right, width, table } = aligned
  if (row >= left.length) return 1
  if (column >= right.length) return -1
  if (left[row] === right[column]) return 0
  const below = cellAt(table, (row + 1) * width + column)
  return below >= cellAt(table, row * width + column + 1) ? -1 : 1
}

const pairAt = (...[step, row, column]: [number, number, number]): [number, number] => [
  step > 0 ? -1 : row,
  step < 0 ? -1 : column
]

// Each member from its own top: its place in the list is not a depth.
const formOf = (member: unknown): string => canonicalForm(member)

// Two lists as pairs of positions, -1 where a side has no member: one put
// in does not make every member after it read as changed.
export function alignItems(
  left: readonly unknown[],
  right: readonly unknown[]
): [number, number][] {
  const forms = { left: left.map(formOf), right: right.map(formOf) }
  const width = right.length + 1
  const aligned = { ...forms, width, table: lcsTable(forms.left, forms.right) }
  const pairs: [number, number][] = []
  let [row, column] = [0, 0]
  while (row < left.length || column < right.length) {
    const step = stepAt(aligned, row, column)
    pairs.push(pairAt(step, row, column))
    row += Number(step <= 0)
    column += Number(step >= 0)
  }
  return pairs
}
