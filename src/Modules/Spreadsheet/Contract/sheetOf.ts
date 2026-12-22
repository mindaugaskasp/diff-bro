import type { Sheet } from '../Domain/Sheet/Sheet'
import type { WireSheet } from './WireSheetSchema'
import type { CellMeta } from '../Domain/Sheet/CellMeta'

type WireMeta = NonNullable<WireSheet['cells']>[number][2]

function metaOf(wire: WireMeta): CellMeta {
  return {
    ...(wire.f ? { formula: wire.f } : {}),
    ...(wire.n === undefined ? {} : { normalForm: wire.n }),
    ...(wire.d === undefined ? {} : { display: wire.d }),
    ...(wire.e ? { isError: true } : {}),
    ...(wire.dt ? { isTemporal: true } : {})
  }
}

// A sheet from an older saved comparison may lack everything but its name.
export function sheetOf(wire: WireSheet): Sheet {
  return {
    name: wire.name,
    isHidden: Boolean(wire.hidden),
    rows: wire.rows ?? [],
    cells: (wire.cells ?? []).map(([row, column, meta]) => [row, column, metaOf(meta)]),
    hiddenRows: wire.hiddenRows ?? []
  }
}
