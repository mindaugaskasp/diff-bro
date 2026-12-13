// The one file that knows where the renderer's side of a picture lives:
// which part of the page is photographed and when, how a tall view is cut
// into strips, the handle a viewer gives the camera to scroll it by, and
// the shutter's sound. The suites beside it are frozen through the
// conversion; only these bindings move.
import type { Ref } from 'vue'
import { planSlices as modulePlan } from '../../../src/Modules/ImageExport/Domain/planSlices'
import { SHUTTER as MODULE_SHUTTER } from '../../../src/Modules/ImageExport/Domain/shutter'
import { afterFrames as moduleAfterFrames } from '../../../src/Modules/ImageExport/Renderer/afterFrames'
import { cameraScroller } from '../../../src/Modules/ImageExport/Renderer/cameraScroller'
import { captureRectOf as moduleRectOf } from '../../../src/Modules/ImageExport/Renderer/captureRectOf'
import { captureRegionOf as moduleRegionOf } from '../../../src/Modules/ImageExport/Renderer/captureRegionOf'
import { CAPTURE_SELECTOR as MODULE_CAPTURE } from '../../../src/Modules/ImageExport/Renderer/captureSelector'
import { diffPaneScroller } from '../../../src/Modules/ImageExport/Renderer/diffPaneScroller'
import { EDITOR_SELECTOR as MODULE_EDITOR } from '../../../src/Modules/ImageExport/Renderer/editorSelector'
import { elementScroller as moduleElementScroller } from '../../../src/Modules/ImageExport/Renderer/elementScroller'
import { hasChangedWithin as moduleHasChanged } from '../../../src/Modules/ImageExport/Renderer/hasChangedWithin'
import { isTrueWithin as moduleIsTrue } from '../../../src/Modules/ImageExport/Renderer/isTrueWithin'
import { paneScroller as modulePaneScroller } from '../../../src/Modules/ImageExport/Renderer/paneScroller'
import { playShutter as modulePlayShutter } from '../../../src/Modules/ImageExport/Renderer/playShutter'
import { selectedBand as moduleSelectedBand } from '../../../src/Modules/ImageExport/Renderer/selectedBand'
import { STAGE_SELECTOR as MODULE_STAGE } from '../../../src/Modules/ImageExport/Renderer/stageSelector'
import { useCaptureRegion as moduleCaptureRegion } from '../../../src/Modules/ImageExport/Renderer/useCaptureRegion'

export interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

// ── where the picture is taken from ──────────────────────────────────────────

export const CAPTURE_SELECTOR: string = MODULE_CAPTURE
export const STAGE_SELECTOR: string = MODULE_STAGE
export const EDITOR_SELECTOR: string = MODULE_EDITOR

// What of a page the camera looks through.
export interface Page {
  querySelector: (selector: string) => unknown
}

// The part of the page to photograph, cut to what is drawn in it; null
// where nothing is on screen.
export const captureRectOf = (page?: Page): Rect | null =>
  page ? moduleRectOf(page) : moduleRectOf()

// The column a stitched picture is cut from, and where the scrolling part
// starts inside it.
export const captureRegionOf = (given: {
  viewport?: unknown
  page?: Page
}): { content: Rect; editorY: number } | null => moduleRegionOf(given)

interface Slice {
  readonly scrollTop: number
  readonly offsetY: number
  readonly height: number
}

export interface SlicePlan {
  readonly slices: Slice[]
  readonly isTruncated: boolean
}

// A view taller than its pane as shots one after another.
export const planSlices = (asked: {
  contentHeight: number
  viewportHeight: number
  maxHeight?: number
  from?: number
  to?: number
}): SlicePlan => modulePlan(asked)

// What paints frames: the window, or a stand-in.
export interface FrameSource {
  requestAnimationFrame: (step: () => void) => unknown
}

interface Wait {
  frames?: number
  frameSource?: FrameSource
}

export const afterFrames = async (frames: number, frameSource: FrameSource): Promise<void> =>
  moduleAfterFrames(frames, frameSource)

// True once what is read is true; false where the frames ran out first.
export const isTrueWithin = async (read: () => unknown, wait?: Wait): Promise<boolean> =>
  moduleIsTrue(read, wait)

// True once what is read differs from what it was when asked.
export const hasChangedWithin = async (read: () => unknown, wait?: Wait): Promise<boolean> =>
  moduleHasChanged(read, wait)

// ── the handle a viewer gives the camera ─────────────────────────────────────

export interface Band {
  readonly top: number
  readonly bottom: number
}

export interface Selection {
  readonly startLine: number
  readonly endLine: number
  readonly isEmpty: boolean
}

// A pane of an editor, by what a picture asks of it.
export interface Pane {
  selection: () => Selection | null
  topOfLine: (line: number) => number
  scrollHeight: () => number
  viewHeight: () => number
  scrollTop: () => number
  scrollTo: (top: number) => void
  element?: () => Element | null
  onSelectionChange?: (listener: () => void) => void
}

export interface Scroller {
  contentHeight: () => number
  viewportHeight: () => number
  scrollTop: () => number
  scrollTo: (top: number) => void
  // The lines picked, as the pixels they take; null for the whole view.
  selection: () => Band | null
  viewportElement: () => Element | null
  // Whole screens of columns a picture cannot reach.
  hiddenColumns?: () => number
}

// The one viewer the camera may scroll: whichever registered last.
export const registerScroller = (scroller: Scroller | null): void => {
  cameraScroller.register(scroller)
}

export const currentScroller = (): Scroller | null => cameraScroller.current() as Scroller | null

// The lines picked in a pane as the pixels they take; null for a bare
// caret, or no pane.
export const selectedBand = (pane: Pane | undefined): Band | null => moduleSelectedBand(pane)

// A scroller over one pane, read each time it is asked.
export const paneScroller = (paneOf: () => Pane, panesOf?: () => Pane[]): Scroller =>
  (panesOf ? modulePaneScroller(paneOf, panesOf) : modulePaneScroller(paneOf)) as Scroller

// A scroller over both panes of a diff editor: it scrolls by the modified
// one and reads the selection from the pane last picked in.
export const diffScroller = (panes: { modified: Pane; original: Pane }): Scroller =>
  diffPaneScroller(panes) as Scroller

// A scroller over a plain scrolling element.
export const elementScroller = (elementOf: () => unknown): Scroller =>
  moduleElementScroller(elementOf as () => Element | null) as Scroller

// Registers a viewer's scrolling box for as long as it is mounted.
export const useCaptureRegion = (box: Ref<Element | null>): void => {
  moduleCaptureRegion(box)
}

// ── the shutter ──────────────────────────────────────────────────────────────

export interface Click {
  readonly at: number
  readonly gain: number
  readonly ms: number
  readonly hz: number
}

export const SHUTTER = MODULE_SHUTTER as { clicks: Click[]; totalMs: number }

type MakeAudio = () => AudioContext

// What is given as the platform's audio, as what makes one: it is built
// with new, as the platform's is.
function audioMakerOf(held: unknown): MakeAudio | null {
  if (typeof held !== 'function') return null
  return (): AudioContext => Reflect.construct(held, []) as AudioContext
}

// Plays the shutter, where there is sound to play it with and it is on.
export const playShutter = (given: { audioContext?: unknown; isEnabled?: boolean }): void => {
  modulePlayShutter({
    ...('audioContext' in given ? { makeAudio: audioMakerOf(given.audioContext) } : {}),
    ...(given.isEnabled === undefined ? {} : { isEnabled: given.isEnabled })
  })
}
