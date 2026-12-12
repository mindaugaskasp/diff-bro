// The one file that knows where the arithmetic of a comparison's views
// lives: the rows of a streamed comparison, the window of a long list, the
// counts on the toolbar, zoom, and the sizes of the preview and the diagram
// panel. The suite beside it is frozen through the conversion; only these
// bindings move.
import * as stats from '../../../src/renderer/src/utils/contentStats.js'
import * as lineStats from '../../../src/renderer/src/utils/diffStats.js'
import * as zoom from '../../../src/renderer/src/utils/diffZoom.js'
import * as preview from '../../../src/renderer/src/utils/previewHeight.js'
import * as resizing from '../../../src/renderer/src/utils/resizeRect.js'
import { STREAMED_LIMITS as LEGACY_LIMITS } from '../../../src/renderer/src/utils/streamedLimits.js'
import * as stream from '../../../src/renderer/src/utils/streamRows.js'
import { naturalWidthOf as legacyWidth } from '../../../src/renderer/src/utils/svgNaturalWidth.js'
import * as virtual from '../../../src/renderer/src/utils/virtualRows.js'

type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

// ── the rows of a streamed comparison ────────────────────────────────────────

export interface RowPlan {
  readonly runs: Int32Array
  // The first display row of each run, and the total after the last.
  readonly starts: Int32Array
  readonly total: number
  readonly count: number
}

export interface StreamRow {
  readonly status: 'same' | 'chg' | 'del' | 'ins'
  // Lines count from zero; null where a side has no line in the row.
  readonly leftLine: number | null
  readonly rightLine: number | null
}

export const buildRowPlan = (runs: unknown): RowPlan => run(stream.buildRowPlan, runs)
export const runIndexAt = (plan: RowPlan, row: number): number => run(stream.runIndexAt, plan, row)
export const rowsIn = (plan: RowPlan, from: number, until: number): StreamRow[] =>
  run(stream.rowsIn, plan, from, until)
export const lineSpanOf = (
  rows: readonly StreamRow[],
  side: 'left' | 'right'
): { from: number; to: number } | null => run(stream.lineSpanOf, rows, side)
export const runStartRow = (plan: RowPlan, runIndex: number): number =>
  run(stream.runStartRow, plan, runIndex)
export const changeRows = (plan: RowPlan, limit?: number): number[] =>
  limit === undefined ? run(stream.changeRows, plan) : run(stream.changeRows, plan, limit)

// The catalogue key of why a streamed comparison cannot do each thing.
export const STREAMED_LIMITS: Readonly<Record<string, string>> = LEGACY_LIMITS

// ── the window of a long list ────────────────────────────────────────────────

export const ROW_HEIGHTS = {
  structure: virtual.SD_ROW_H as number,
  grid: virtual.GRID_ROW_H as number,
  stream: virtual.STREAM_ROW_H as number
}
export const OVERSCAN: number = virtual.OVERSCAN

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

export const rowWindow = (measured: Measured): RowWindow => run(virtual.rowWindow, measured)

// ── the counts on the toolbar ────────────────────────────────────────────────

// A changed block as the editor reports it; an end of 0 means that side has
// no line in the block.
export interface LineChange {
  readonly originalStartLineNumber: number
  readonly originalEndLineNumber: number
  readonly modifiedStartLineNumber: number
  readonly modifiedEndLineNumber: number
}

export const diffLineStats = (
  changes: readonly LineChange[] | null | undefined
): { additions: number; deletions: number } | null => run(lineStats.diffLineStats, changes)

export const contentStats = (text?: string): { lines: number; characters: number } =>
  text === undefined ? run(stats.contentStats) : run(stats.contentStats, text)

// ── zoom ─────────────────────────────────────────────────────────────────────

export const ZOOM_STEPS: readonly number[] = zoom.ZOOM_STEPS
export const ZOOM_DEFAULT: number = zoom.ZOOM_DEFAULT
export const steppedZoom = (current: number, direction: number): number =>
  run(zoom.steppedZoom, current, direction)
export const canZoom = (current: number, direction: number): boolean =>
  run(zoom.canZoom, current, direction)
export const zoomedPx = (size: number, level: number): number => run(zoom.zoomedPx, size, level)
export const zoomLabel = (level: number): string => run(zoom.zoomLabel, level)

// ── the preview under the editor ─────────────────────────────────────────────

export const PREVIEW_H: number = preview.PREVIEW_H
export const PREVIEW_MIN: number = preview.PREVIEW_MIN
export const clampPreviewHeight = (asked: unknown, space: number): number =>
  run(preview.clampPreviewHeight, asked, space)
// The height kept from last time, as it was stored.
export const storedPreviewHeight = (raw: string | null): number =>
  run(preview.readPreviewHeight, raw)

// ── the diagram panel ────────────────────────────────────────────────────────

export interface Rect {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export interface Drag {
  readonly rect: Rect
  readonly corner: 'nw' | 'ne' | 'sw' | 'se'
  readonly deltaX: number
  readonly deltaY: number
  readonly min: { width: number; height: number }
  readonly bounds: { minX: number; minY: number; maxX: number; maxY: number }
}

export function resizeRect(drag: Drag): Rect {
  const { deltaX, deltaY, ...rest } = drag
  return run(resizing.resizeRect, { ...rest, dx: deltaX, dy: deltaY })
}

export const centeredRect = (
  size: { width: number; height: number },
  viewport: { width: number; height: number }
): Rect => run(resizing.centeredRect, size.width, size.height, viewport.width, viewport.height)

// The width a drawing's viewBox asks for, or null.
export const naturalWidthOf = (viewBox: unknown): number | null => run(legacyWidth, viewBox)
