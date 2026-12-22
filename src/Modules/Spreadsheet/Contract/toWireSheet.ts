import type { Sheet } from '../Domain/Sheet/Sheet'
import type { WireSheet } from './WireSheetSchema'
import type { CellMeta } from '../Domain/Sheet/CellMeta'

type WireCells = NonNullable<WireSheet['cells']>
type WireMeta = WireCells[number][2]

function wireMetaOf(meta: CellMeta): WireMeta {
  return {
    ...(meta.formula === undefined ? {} : { f: meta.formula }),
    ...(meta.normalForm === undefined ? {} : { n: meta.normalForm }),
    ...(meta.display === undefined ? {} : { d: meta.display }),
    ...(meta.isError ? { e: true } : {}),
    ...(meta.isTemporal ? { dt: true } : {})
  }
}

export function toWireSheet(sheet: Sheet): WireSheet {
  return {
    name: sheet.name,
    hidden: sheet.isHidden,
    rows: sheet.rows.map((row) => [...row]),
    cells: sheet.cells.map(([row, column, meta]) => [row, column, wireMetaOf(meta)]),
    hiddenRows: [...sheet.hiddenRows]
  }
}
