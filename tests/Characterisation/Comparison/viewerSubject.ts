// The one file that knows where the viewers' moving parts live: the window
// of a long list as it scrolls, zoom and pan, the resizable panel, the
// preview's height, the columns that name a row, the grid comparison, and
// the scrolling box a picture is taken of. The suites beside it are frozen
// through the conversion; only these bindings move.
import { type ComputedRef, type Ref, createApp, h } from 'vue'
import { useDiffStore as appUseDiffStore } from '../../../src/App/Renderer/useDiffStore'
import { useCaptureRegion as legacyCaptureRegion } from '../../../src/renderer/src/composables/useCaptureRegion.js'
import { useKeyColumns as legacyKeyColumns } from '../../../src/renderer/src/composables/useKeyColumns.js'
import { usePreviewResize as legacyPreviewResize } from '../../../src/renderer/src/composables/usePreviewResize.js'
import { useResizable as legacyResizable } from '../../../src/renderer/src/composables/useResizable.js'
import { useSpreadsheetDiff as legacySpreadsheetDiff } from '../../../src/renderer/src/composables/useSpreadsheetDiff.js'
import {
  TOLERANCES as legacyTolerances,
  TOLERANCE_UNITS as legacyUnits
} from '../../../src/renderer/src/composables/useToleranceChoice.js'
import { useVirtualRows as legacyVirtualRows } from '../../../src/renderer/src/composables/useVirtualRows.js'
import { useZoomPan as legacyZoomPan } from '../../../src/renderer/src/composables/useZoomPan.js'
import * as scrolling from '../../../src/renderer/src/utils/diffScroller.js'

type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

export { PREVIEW_HEIGHT } from '../../../src/Modules/Comparison/Domain/previewHeight'

export const useDiffStore = appUseDiffStore

// ── the window of a long list ────────────────────────────────────────────────

export interface RowWindow {
  readonly start: number
  readonly end: number
  readonly padTop: number
  readonly padBottom: number
}

export const useVirtualRows = (...given: readonly unknown[]): ComputedRef<RowWindow> =>
  run(legacyVirtualRows, ...given)

// ── zoom and pan ─────────────────────────────────────────────────────────────

export interface ZoomPan {
  readonly scale: Ref<number>
  readonly offsetX: Ref<number>
  readonly offsetY: Ref<number>
  readonly percent: ComputedRef<number>
  zoom(factor: number): void
  fit(): void
  onWheel(wheel: unknown): void
  onDown(pointer: unknown): void
  onMove(pointer: unknown): void
  onUp(): void
}

export function useZoomPan(): ZoomPan {
  const legacy = run(legacyZoomPan) as Record<string, never>
  const moved = { offsetX: legacy['tx'], offsetY: legacy['ty'], percent: legacy['pct'] }
  return { ...legacy, ...moved } as unknown as ZoomPan
}

// ── the preview's height ─────────────────────────────────────────────────────

export interface PreviewResize {
  readonly height: Ref<number>
  readonly isResizing: Ref<boolean>
  start(pointer: unknown): void
  end(): void
  reset(): void
}

export function usePreviewResize(space: () => number): PreviewResize {
  const { resizing, ...rest } = run(legacyPreviewResize, space) as Record<string, never>
  return { ...rest, isResizing: resizing } as unknown as PreviewResize
}

// ── the columns that name a row ──────────────────────────────────────────────

export interface KeyColumns {
  readonly bySheet: Ref<Map<string, number[]>>
  readonly activeKeyColumns: ComputedRef<number[]>
  toggleKeyColumn(index: number): void
  clearKeyColumns(): void
}

export const useKeyColumns = (
  sheetName: () => string | undefined,
  resetOn?: readonly (() => unknown)[]
): KeyColumns =>
  resetOn === undefined
    ? run(legacyKeyColumns, sheetName)
    : run(legacyKeyColumns, sheetName, resetOn)

// ── the grid comparison ──────────────────────────────────────────────────────

export interface SpreadsheetDiff {
  readonly sheets: ComputedRef<Record<string, never>[]>
  readonly active: Ref<number>
  readonly activeSheet: ComputedRef<Record<string, never> | null>
  readonly totals: ComputedRef<{ changed: number; added: number; removed: number; columns: number }>
  readonly isIdentical: ComputedRef<boolean>
  select(index: number): void
  readonly isShowingFormulas: Ref<boolean>
  readonly hasFormulas: ComputedRef<boolean>
  readonly toleranceId: Ref<string>
  readonly customValue: Ref<unknown>
  readonly customUnit: Ref<string>
  readonly tolerance: ComputedRef<{ abs?: number; pct?: number } | null>
  readonly activeKeyColumns: ComputedRef<number[]>
  toggleKeyColumn(index: number): void
  clearKeyColumns(): void
}

export function useSpreadsheetDiff(): SpreadsheetDiff {
  const { identical, showFormulas, ...rest } = run(legacySpreadsheetDiff) as Record<string, never>
  return {
    ...rest,
    isIdentical: identical,
    isShowingFormulas: showFormulas
  } as unknown as SpreadsheetDiff
}

// ── the scrolling box a picture is taken of ──────────────────────────────────

export interface Band {
  readonly top: number
  readonly bottom: number
}

export interface Scroller {
  contentHeight(): number
  viewportHeight(): number
  scrollTop(): number
  scrollTo(top: number): void
  selection(): Band | null
  viewportEl(): Element | null
  hiddenColumns?(): number
}

export const useCaptureRegion = (element: Ref<Element | null>): void => {
  run(legacyCaptureRegion, element)
}
export const diffScroller = (): Scroller | null => run(scrolling.getDiffScroller)
export const registerDiffScroller = (scroller: Scroller | null): void => {
  run(scrolling.setDiffScroller, scroller)
}
export const selectedBand = (pane: unknown): Band | null => run(scrolling.selectedBand, pane)
export const monacoScroller = (...given: readonly unknown[]): Scroller =>
  run(scrolling.monacoScroller, ...given)
export const monacoDiffScroller = (editorOf: () => unknown): Scroller =>
  run(scrolling.monacoDiffScroller, editorOf)
export const elementScroller = (elementOf: () => unknown): Scroller =>
  run(scrolling.elementScroller, elementOf)

// ── what the cases stand on ──────────────────────────────────────────────────

// What was kept of the preview's height, as it was stored.
export function storedPreview(): { height?: number } {
  return JSON.parse(localStorage.getItem('diffbro.mermaidPreview') ?? '{}') as { height?: number }
}

// A composable that needs a component around it, run in one: the handle
// unmounts it.
export function mountWith(setup: () => void): () => void {
  const app = createApp({
    setup() {
      setup()
      return (): unknown => h('div')
    }
  })
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  return (): void => {
    app.unmount()
    host.remove()
  }
}

// How close two numbers must be to count as one figure, as it is offered,
// and the units a typed tolerance is in.
export const TOLERANCE_OPTIONS: readonly object[] = legacyTolerances
export const TOLERANCE_UNIT_OPTIONS: readonly object[] = legacyUnits

// ── the panel a diagram opens in ─────────────────────────────────────────────

export interface Panel {
  readonly rect: { left: number; top: number; width: number; height: number }
  setCentered(width: number, height: number): void
  // A drag of one corner begins: the pointer is followed until it is let go.
  beginResize(corner: string, pointer: unknown): void
}

export const useResizable = (limits: { min: { width: number; height: number } }): Panel =>
  run(legacyResizable, limits)
