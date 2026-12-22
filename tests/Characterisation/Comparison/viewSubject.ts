// The one file that knows where the arithmetic of a comparison's views
// lives: the rows of a streamed comparison, the window of a long list, the
// counts on the toolbar, zoom, and the sizes of the preview and the diagram
// panel. The suite beside it is frozen through the conversion; only these
// bindings move.
import { buildRowPlan as moduleRowPlan } from '../../../src/Modules/Comparison/Domain/RowPlan/buildRowPlan'
import { canZoom as moduleCanZoom } from '../../../src/Modules/Comparison/Domain/Zoom/canZoom'
import { centeredRect as moduleCentered } from '../../../src/Modules/Comparison/Domain/Resize/centeredRect'
import { changeRows as moduleChangeRows } from '../../../src/Modules/Comparison/Domain/RowPlan/changeRows'
import { clampPreviewHeight as moduleClamp } from '../../../src/Modules/Comparison/Domain/Resize/clampPreviewHeight'
import { contentStats as moduleStats } from '../../../src/Modules/Comparison/Domain/Toolbar/contentStats'
import { diffLineStats as moduleLineStats } from '../../../src/Modules/Comparison/Domain/Toolbar/diffLineStats'
import { GRID_ROW_HEIGHT } from '../../../src/Modules/Spreadsheet/Domain/Sheet/gridRowHeight'
import { lineSpanOf as moduleSpan } from '../../../src/Modules/Comparison/Domain/RowPlan/lineSpanOf'
import { naturalWidthOf as moduleWidth } from '../../../src/Modules/Comparison/Domain/Diagram/naturalWidthOf'
import { PREVIEW_HEIGHT } from '../../../src/Modules/Comparison/Domain/Resize/previewHeight'
import { PREVIEW_MIN_HEIGHT } from '../../../src/Modules/Comparison/Domain/Resize/previewMinHeight'
import type { Rect } from '../../../src/Modules/Comparison/Domain/Resize/Rect'
import {
  type CornerDrag,
  resizeRect as moduleResize
} from '../../../src/Modules/Comparison/Domain/Resize/resizeRect'
import { ROW_OVERSCAN } from '../../../src/Shared/Kernel/rowOverscan'
import type { RowPlan } from '../../../src/Modules/Comparison/Domain/RowPlan/RowPlan'
import { rowsIn as moduleRowsIn } from '../../../src/Modules/Comparison/Domain/RowPlan/rowsIn'
import {
  type Measured,
  type RowWindow,
  rowWindow as moduleWindow
} from '../../../src/Shared/Kernel/rowWindow'
import { runIndexAt as moduleRunIndex } from '../../../src/Modules/Comparison/Domain/RowPlan/runIndexAt'
import { runStartRow as moduleRunStart } from '../../../src/Modules/Comparison/Domain/RowPlan/runStartRow'
import { steppedZoom as moduleStepped } from '../../../src/Modules/Comparison/Domain/Zoom/steppedZoom'
import { storedPreviewHeight as moduleStored } from '../../../src/Modules/Comparison/Domain/Resize/storedPreviewHeight'
import { STREAMED_LIMITS as MODULE_LIMITS } from '../../../src/Modules/Comparison/Domain/Toolbar/streamedLimits'
import { STREAM_ROW_HEIGHT } from '../../../src/Modules/Comparison/Domain/RowPlan/streamRowHeight'
import { STRUCTURE_ROW_HEIGHT } from '../../../src/Modules/Comparison/Domain/Structure/structureRowHeight'
import { ZOOM_DEFAULT as MODULE_ZOOM_DEFAULT } from '../../../src/Modules/Comparison/Domain/Zoom/zoomDefault'
import { zoomedPx as moduleZoomedPx } from '../../../src/Shared/Kernel/zoomedPx'
import { zoomLabel as moduleZoomLabel } from '../../../src/Modules/Comparison/Domain/Zoom/zoomLabel'
import { ZOOM_STEPS as MODULE_ZOOM_STEPS } from '../../../src/Modules/Comparison/Domain/Zoom/zoomSteps'
import type { LineChange } from '../../../src/Modules/Comparison/Domain/Toolbar/LineChange'
import type { Size } from '../../../src/Modules/Comparison/Domain/Resize/Size'
import type { StreamRow } from '../../../src/Modules/Comparison/Domain/RowPlan/StreamRow'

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
