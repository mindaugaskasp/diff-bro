// The one file that knows where the arithmetic of a comparison's views
// lives: the rows of a streamed comparison, the window of a long list, the
// counts on the toolbar, zoom, and the sizes of the preview and the diagram
// panel. The suite beside it is frozen through the conversion; only these
// bindings move.
import { buildRowPlan as moduleRowPlan } from '../../../src/Modules/Comparison/Domain/buildRowPlan'
import { canZoom as moduleCanZoom } from '../../../src/Modules/Comparison/Domain/canZoom'
import { centeredRect as moduleCentered } from '../../../src/Modules/Comparison/Domain/centeredRect'
import { changeRows as moduleChangeRows } from '../../../src/Modules/Comparison/Domain/changeRows'
import { clampPreviewHeight as moduleClamp } from '../../../src/Modules/Comparison/Domain/clampPreviewHeight'
import { contentStats as moduleStats } from '../../../src/Modules/Comparison/Domain/contentStats'
import {
  type LineChange,
  diffLineStats as moduleLineStats
} from '../../../src/Modules/Comparison/Domain/diffLineStats'
import { GRID_ROW_HEIGHT } from '../../../src/Modules/Comparison/Domain/gridRowHeight'
import { lineSpanOf as moduleSpan } from '../../../src/Modules/Comparison/Domain/lineSpanOf'
import { naturalWidthOf as moduleWidth } from '../../../src/Modules/Comparison/Domain/naturalWidthOf'
import { PREVIEW_HEIGHT } from '../../../src/Modules/Comparison/Domain/previewHeight'
import { PREVIEW_MIN_HEIGHT } from '../../../src/Modules/Comparison/Domain/previewMinHeight'
import type { Rect, Size } from '../../../src/Modules/Comparison/Domain/Rect'
import {
  type CornerDrag,
  resizeRect as moduleResize
} from '../../../src/Modules/Comparison/Domain/resizeRect'
import { ROW_OVERSCAN } from '../../../src/Modules/Comparison/Domain/rowOverscan'
import type { RowPlan, StreamRow } from '../../../src/Modules/Comparison/Domain/RowPlan'
import { rowsIn as moduleRowsIn } from '../../../src/Modules/Comparison/Domain/rowsIn'
import {
  type Measured,
  type RowWindow,
  rowWindow as moduleWindow
} from '../../../src/Modules/Comparison/Domain/rowWindow'
import { runIndexAt as moduleRunIndex } from '../../../src/Modules/Comparison/Domain/runIndexAt'
import { runStartRow as moduleRunStart } from '../../../src/Modules/Comparison/Domain/runStartRow'
import { steppedZoom as moduleStepped } from '../../../src/Modules/Comparison/Domain/steppedZoom'
import { storedPreviewHeight as moduleStored } from '../../../src/Modules/Comparison/Domain/storedPreviewHeight'
import { STREAMED_LIMITS as MODULE_LIMITS } from '../../../src/Modules/Comparison/Domain/streamedLimits'
import { STREAM_ROW_HEIGHT } from '../../../src/Modules/Comparison/Domain/streamRowHeight'
import { STRUCTURE_ROW_HEIGHT } from '../../../src/Modules/Comparison/Domain/structureRowHeight'
import { ZOOM_DEFAULT as MODULE_ZOOM_DEFAULT } from '../../../src/Modules/Comparison/Domain/zoomDefault'
import { zoomedPx as moduleZoomedPx } from '../../../src/Modules/Comparison/Domain/zoomedPx'
import { zoomLabel as moduleZoomLabel } from '../../../src/Modules/Comparison/Domain/zoomLabel'
import { ZOOM_STEPS as MODULE_ZOOM_STEPS } from '../../../src/Modules/Comparison/Domain/zoomSteps'

export type { LineChange, Measured, Rect, RowPlan, RowWindow, StreamRow }
export type Drag = CornerDrag

// ── the rows of a streamed comparison ────────────────────────────────────────

export const buildRowPlan = (runs: unknown): RowPlan => moduleRowPlan(runs)
export const runIndexAt = (plan: RowPlan, row: number): number => moduleRunIndex(plan, row)
export const rowsIn = (plan: RowPlan, from: number, until: number): StreamRow[] =>
  moduleRowsIn(plan, from, until)
export const lineSpanOf = (
  rows: readonly StreamRow[],
  side: 'left' | 'right'
): { from: number; to: number } | null => moduleSpan(rows, side)
export const runStartRow = (plan: RowPlan, runIndex: number): number =>
  moduleRunStart(plan, runIndex)
export const changeRows = (plan: RowPlan, limit?: number): number[] =>
  limit === undefined ? moduleChangeRows(plan) : moduleChangeRows(plan, limit)

// The catalogue key of why a streamed comparison cannot do each thing.
export const STREAMED_LIMITS: Readonly<Record<string, string>> = MODULE_LIMITS

// ── the window of a long list ────────────────────────────────────────────────

export const ROW_HEIGHTS = {
  structure: STRUCTURE_ROW_HEIGHT as number,
  grid: GRID_ROW_HEIGHT as number,
  stream: STREAM_ROW_HEIGHT as number
}
export const OVERSCAN: number = ROW_OVERSCAN

export const rowWindow = (measured: Measured): RowWindow => moduleWindow(measured)

// ── the counts on the toolbar ────────────────────────────────────────────────

export const diffLineStats = (
  changes: readonly LineChange[] | null | undefined
): { additions: number; deletions: number } | null => moduleLineStats(changes)

export const contentStats = (text?: string): { lines: number; characters: number } =>
  text === undefined ? moduleStats() : moduleStats(text)

// ── zoom ─────────────────────────────────────────────────────────────────────

export const ZOOM_STEPS: readonly number[] = MODULE_ZOOM_STEPS
export const ZOOM_DEFAULT: number = MODULE_ZOOM_DEFAULT
export const steppedZoom = (current: number, direction: number): number =>
  moduleStepped(current, direction)
export const canZoom = (current: number, direction: number): boolean =>
  moduleCanZoom(current, direction)
export const zoomedPx = (size: number, level: number): number => moduleZoomedPx(size, level)
export const zoomLabel = (level: number): string => moduleZoomLabel(level)

// ── the preview under the editor ─────────────────────────────────────────────

export const PREVIEW_H: number = PREVIEW_HEIGHT
export const PREVIEW_MIN: number = PREVIEW_MIN_HEIGHT
export const clampPreviewHeight = (asked: unknown, space: number): number =>
  moduleClamp(asked, space)
// The height kept from last time, as it was stored.
export const storedPreviewHeight = (raw: string | null): number => moduleStored(raw)

// ── the diagram panel ────────────────────────────────────────────────────────

export const resizeRect = (drag: Drag): Rect => moduleResize(drag)

export const centeredRect = (size: Size, viewport: Size): Rect => moduleCentered(size, viewport)

// The width a drawing's viewBox asks for, or null.
export const naturalWidthOf = (viewBox: unknown): number | null => moduleWidth(viewBox)
