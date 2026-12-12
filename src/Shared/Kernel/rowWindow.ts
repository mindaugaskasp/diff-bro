import { ROW_OVERSCAN } from './rowOverscan'

// Before the first layout there is nothing to measure, and drawing every
// row then is the very freeze a window is there to prevent.
const UNMEASURED_ROWS = 60

export interface Measured {
  readonly total: number
  readonly rowHeight: number
  readonly scrollTop: number
  readonly viewportHeight: number
  readonly overscan?: number
}

export interface RowWindow {
  readonly start: number
  readonly end: number
  readonly padTop: number
  readonly padBottom: number
}

const countOf = (total: number): number => (total > 0 ? Math.floor(total) : 0)

function measuredWindow(measured: Measured, count: number): RowWindow {
  const { rowHeight, scrollTop, viewportHeight, overscan = ROW_OVERSCAN } = measured
  const top = Math.min(Math.max(Number.isNaN(scrollTop) ? 0 : scrollTop, 0), count * rowHeight)
  const start = Math.max(0, Math.floor(top / rowHeight) - overscan)
  const end = Math.min(count, start + Math.ceil(viewportHeight / rowHeight) + overscan * 2)
  return { start, end, padTop: start * rowHeight, padBottom: (count - end) * rowHeight }
}

// Which part of a long list of rows is worth drawing, and the padding that
// stands in for the rest.
export function rowWindow(measured: Measured): RowWindow {
  const { rowHeight, viewportHeight } = measured
  const count = countOf(measured.total)
  if (!(rowHeight > 0) || count === 0) return { start: 0, end: count, padTop: 0, padBottom: 0 }
  if (viewportHeight > 0) return measuredWindow(measured, count)
  const end = Math.min(count, UNMEASURED_ROWS)
  return { start: 0, end, padTop: 0, padBottom: (count - end) * rowHeight }
}
