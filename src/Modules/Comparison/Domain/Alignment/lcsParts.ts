import type { Run } from './AlignmentPart'
import { lcsTable } from './lcsTable'
import type { LineMatcher } from './lineMatcher'
import { RunBuilder } from './RunBuilder'
import type { Region } from './Region'

type Step = 'keep' | 'remove' | 'insert'

interface Cursor {
  row: number
  column: number
}

// What the table says of the line pair under the cursor.
function stepper(isSame: LineMatcher, region: Region): (cursor: Cursor) => Step {
  const width = region.rightEnd - region.rightStart + 1
  const table = lcsTable(isSame, region)
  const cell = (row: number, column: number): number => Number(table[row * width + column])
  return ({ row, column }) => {
    if (isSame(region.leftStart + row, region.rightStart + column)) return 'keep'
    return cell(row + 1, column) >= cell(row, column + 1) ? 'remove' : 'insert'
  }
}

function take(...[builder, cursor, step]: [RunBuilder, Cursor, Step]): void {
  const { row, column } = cursor
  if (step === 'keep') builder.keep(row, column)
  else if (step === 'remove') builder.remove(row, column)
  else builder.insert(row, column)
  Object.assign(cursor, {
    row: row + (step === 'insert' ? 0 : 1),
    column: column + (step === 'remove' ? 0 : 1)
  })
}

// A region aligned exactly, by walking its table from the top left.
export function lcsParts(isSame: LineMatcher, region: Region): Run[] {
  const rows = region.leftEnd - region.leftStart
  const columns = region.rightEnd - region.rightStart
  const stepAt = stepper(isSame, region)
  const builder = new RunBuilder(region)
  const cursor = { row: 0, column: 0 }
  while (cursor.row < rows && cursor.column < columns) take(builder, cursor, stepAt(cursor))
  return builder.finish(cursor.row, cursor.column)
}
