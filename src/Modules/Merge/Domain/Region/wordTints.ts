import { lineColumns } from './lineColumns'

export interface WordTint {
  readonly row: number
  readonly span: [from: number, until: number]
}

interface Sides {
  readonly ours: readonly string[]
  readonly theirs: readonly string[]
}

type Differing = NonNullable<ReturnType<typeof lineColumns>>

function isPaired(region: Sides | null | undefined): region is Sides {
  return (
    region !== null &&
    region !== undefined &&
    region.ours.length > 0 &&
    region.ours.length === region.theirs.length
  )
}

function differingRows({ ours, theirs }: Sides): { row: number; columns: Differing }[] {
  return ours.flatMap((line, row) =>
    theirs.slice(row, row + 1).flatMap((their) => {
      const columns = lineColumns(line, their)
      return columns ? [{ row, columns }] : []
    })
  )
}

// What differs inside a region's lines, row by row, on each side. Only when
// both sides have as many lines: pairing the third against the third says
// nothing once a side added or removed one.
export function wordTints(region: Sides | null | undefined): {
  ours: WordTint[]
  theirs: WordTint[]
} {
  const rows = isPaired(region) ? differingRows(region) : []
  return {
    ours: rows.map(({ row, columns }) => ({ row, span: columns.ours })),
    theirs: rows.map(({ row, columns }) => ({ row, span: columns.theirs }))
  }
}
