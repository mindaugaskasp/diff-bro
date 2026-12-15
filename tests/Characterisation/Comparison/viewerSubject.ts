// The one file that knows where the viewers' moving parts live: the window
// of a long list as it scrolls, zoom and pan, the resizable panel, the
// preview's height, the columns that name a row, the grid comparison, and
// the scrolling box a picture is taken of. The suites beside it are frozen
// through the conversion; only these bindings move.
import { type ComputedRef, type Ref, createApp, h } from 'vue'
import { useDiffStore as appUseDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { cameraScroller } from '../../../src/Modules/ImageExport/Renderer/cameraScroller'
import { useCaptureRegion as moduleCaptureRegion } from '../../../src/Modules/ImageExport/Renderer/useCaptureRegion'
import { useKeyColumns as legacyKeyColumns } from '../../../src/Modules/Spreadsheet/Renderer/useKeyColumns'
import { usePreviewResize as legacyPreviewResize } from '../../../src/App/RendererProcess/Comparison/usePreviewResize'
import { useResizable as legacyResizable } from '../../../src/Modules/Comparison/Renderer/Resize/useResizable'
import { TOLERANCES as legacyTolerances } from '../../../src/Modules/Spreadsheet/Renderer/tolerances'
import { TOLERANCE_UNITS as legacyUnits } from '../../../src/Modules/Spreadsheet/Renderer/toleranceUnits'
import { useSpreadsheetDiff as moduleSpreadsheetDiff } from '../../../src/Modules/Spreadsheet/Renderer/useSpreadsheetDiff'
import { useVirtualRows as legacyVirtualRows } from '../../../src/Shared/Ui/Row/useVirtualRows'
import { useZoomPan as moduleZoomPan } from '../../../src/Modules/Comparison/Renderer/Diagram/useZoomPan'

type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

export { PREVIEW_HEIGHT } from '../../../src/Modules/Comparison/Domain/Resize/previewHeight'

export const useDiffStore = appUseDiffStore

// ── the window of a long list ────────────────────────────────────────────────

export interface RowWindow {
  readonly start: number
  readonly end: number
  readonly padTop: number
  readonly padBottom: number
}

// The cases hand in a stand-in for the box: nothing is laid out here.
export const useVirtualRows = (...given: readonly unknown[]): ComputedRef<RowWindow> =>
  run(legacyVirtualRows, ...given)

// ── zoom and pan ─────────────────────────────────────────────────────────────

export interface ZoomPan {
  readonly scale: Ref<number>
  readonly offsetX: Ref<number>
  readonly offsetY: Ref<number>
  readonly percent: ComputedRef<number>
  readonly transform: ComputedRef<string>
  zoom(factor: number): void
  fit(): void
  onWheel(wheel: unknown): void
  onDown(pointer: unknown): void
  onMove(pointer: unknown): void
  onUp(): void
}

export const useZoomPan = (): ZoomPan => moduleZoomPan()

// ── the preview's height ─────────────────────────────────────────────────────

export interface PreviewResize {
  readonly height: Ref<number>
  readonly isResizing: Ref<boolean>
  start(pointer: unknown): void
  end(): void
  reset(): void
}

export const usePreviewResize = (space: () => number): PreviewResize => legacyPreviewResize(space)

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

export const useSpreadsheetDiff = (): SpreadsheetDiff =>
  moduleSpreadsheetDiff(() => appUseDiffStore().gridSheets() as never) as unknown as SpreadsheetDiff

// ── the scrolling box a picture is taken of ──────────────────────────────────

interface Band {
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
  moduleCaptureRegion(element)
}

// The scroller a case registered, by the one the module holds for it.
const registered = new WeakMap<object, Scroller>()

export function diffScroller(): Scroller | null {
  const held = cameraScroller.current()
  if (!held) return null
  return registered.get(held) ?? ({ ...held, viewportEl: () => held.viewportElement() } as Scroller)
}

export function registerDiffScroller(scroller: Scroller | null): void {
  if (!scroller) {
    cameraScroller.register(null)
    return
  }
  const own = { ...scroller, viewportElement: (): Element | null => scroller.viewportEl() }
  registered.set(own, scroller)
  cameraScroller.register(own)
}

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
