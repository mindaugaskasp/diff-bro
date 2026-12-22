import type { DiffEdit } from './DiffEdit'
import type { DiffSign } from './DiffSign'
interface Aligned {
  readonly left: readonly string[]
  readonly right: readonly string[]
  readonly width: number
  readonly table: Uint16Array
}

const cellAt = (table: Uint16Array, index: number): number => Number(table[index])

// The longest common run of lines, counted from each pair of positions to
// the end.
function lcsCounts(left: readonly string[], right: readonly string[]): Uint16Array {
  const width = right.length + 1
  const table = new Uint16Array((left.length + 1) * width)
  for (let row = left.length - 1; row >= 0; row -= 1) {
    for (let column = right.length - 1; column >= 0; column -= 1) {
      const [here, below] = [row * width + column, (row + 1) * width + column]
      const kept = Math.max(cellAt(table, below), cellAt(table, here + 1))
      table[here] = left[row] === right[column] ? cellAt(table, below + 1) + 1 : kept
    }
  }
  return table
}

// A line both sides have is kept; otherwise the removed line goes first.
function signAt(...[aligned, row, column]: [Aligned, number, number]): DiffSign {
  const { left, right, width, table } = aligned
  if (left[row] === right[column]) return ' '
  const below = cellAt(table, (row + 1) * width + column)
  return below >= cellAt(table, row * width + column + 1) ? '-' : '+'
}

const editsOf = (lines: readonly string[], sign: DiffSign): DiffEdit[] =>
  lines.map((text) => ({ sign, text }))

// The edits that turn one list of lines into another, in the order they
// are written out.
export function lcsEdits(left: readonly string[], right: readonly string[]): DiffEdit[] {
  const aligned = { left, right, width: right.length + 1, table: lcsCounts(left, right) }
  const edits: DiffEdit[] = []
  let [row, column] = [0, 0]
  while (row < left.length && column < right.length) {
    const sign = signAt(aligned, row, column)
    edits.push({ sign, text: String(sign === '+' ? right[column] : left[row]) })
    row += Number(sign !== '+')
    column += Number(sign !== '-')
  }
  return [...edits, ...editsOf(left.slice(row), '-'), ...editsOf(right.slice(column), '+')]
}
