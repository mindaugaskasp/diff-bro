import { ROW_OVERSCAN } from './rowOverscan'
import type { RowWindow } from './rowWindow'

interface SectionMeasured {
  readonly total: number
  readonly rowHeight: number
  // From the top of the box that scrolls down to the first row: null until measured.
  readonly top: number | null
  readonly viewportHeight: number
  readonly overscan?: number
}

const within = (...[place, low, high]: [number, number, number]): number =>
  Math.min(Math.max(place, low), high)

// The rows of one list among several in a box that scrolls: a list out of
// sight draws none. With no row height nothing can stand in for a row, so
// every row is drawn.
export function sectionWindow(measured: SectionMeasured): RowWindow {
  const { total, rowHeight, top, viewportHeight, overscan = ROW_OVERSCAN } = measured
  if (!(rowHeight > 0)) return { start: 0, end: total, padTop: 0, padBottom: 0 }
  if (top === null || !(viewportHeight > 0))
    return { start: 0, end: 0, padTop: 0, padBottom: total * rowHeight }
  const reach = overscan * rowHeight
  const start = within(Math.floor((-top - reach) / rowHeight), 0, total)
  const end = within(Math.ceil((viewportHeight - top + reach) / rowHeight), start, total)
  return { start, end, padTop: start * rowHeight, padBottom: (total - end) * rowHeight }
}
