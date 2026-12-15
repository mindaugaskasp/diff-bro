import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { Band } from '../Domain/Band'
import { planSlices } from '../Domain/planSlices'
import type { CaptureSlice, SlicePlan } from '../Domain/SlicePlan'
import { afterFrames } from './afterFrames'
import { cameraScroller } from './cameraScroller'
import { captureRectOf } from './captureRectOf'
import { type CaptureRegion, captureRegionOf } from './captureRegionOf'
import { hasChangedWithin } from './hasChangedWithin'
import type { ImageExportPorts } from './ImageExportPorts'
import type { Taken } from './ImageExportStore'
import type { Scroller } from './Scroller'

// Frames for a view scrolled to a new place to draw its lines.
const SCROLL_FRAMES = 3
// A streamed view reads the rows scrolled to off disk, so they arrive on
// a round trip and not on the next frame: it says when it holds them.
const STREAM_SETTLE_FRAMES = 90

type Shot = Result<Omit<Taken, 'hiddenColumns'>, string>

interface TallShot {
  readonly ports: ImageExportPorts
  readonly plan: SlicePlan
  readonly region: CaptureRegion
  readonly scroller: Scroller
}

// The first strip carries the strip over the scrolling part with it,
// where it starts at the pane's top: the two are one box then. Where the
// scroll stopped short of the lines wanted they sit further down the
// pane, and the strip is cut from there alone, like every strip after.
function stripRect(region: CaptureRegion, slice: CaptureSlice, isFirst: boolean): object {
  const { x, y, width } = region.content
  const hasHeader = isFirst && slice.offsetY === 0
  if (hasHeader) return { x, y, width, height: region.editorY - y + slice.height }
  return { x, y: region.editorY + slice.offsetY, width, height: slice.height }
}

async function shootStrip(
  shot: TallShot,
  slice: CaptureSlice,
  isFirst: boolean
): Promise<Result<null, string>> {
  const { ports, region, scroller } = shot
  const [comparison, frameSource] = [ports.comparison(), ports.frames()]
  scroller.scrollTo(slice.scrollTop)
  if (!isFirst && comparison.isStreamed()) {
    await hasChangedWithin(comparison.revision, { frames: STREAM_SETTLE_FRAMES, frameSource })
  }
  await afterFrames(SCROLL_FRAMES, frameSource)
  return ports.camera.appendImageSlice({ rect: stripRect(region, slice, isFirst), isFirst })
}

// Every strip in turn; it stops at the first main refuses.
async function shootStrips(
  shot: TallShot,
  markTail: (isTail: boolean) => void
): Promise<Result<null, string>> {
  for (const [place, slice] of shot.plan.slices.entries()) {
    const added = await shootStrip(shot, slice, place === 0)
    if (!added.ok) return added
    markTail(true)
  }
  return ok(null)
}

// A pane at a time, then the join. A still frame hides the walk, and leaves
// only once the reader's place is back and drawn.
async function shootTall(shot: TallShot, markTail: (isTail: boolean) => void): Promise<Shot> {
  const { ports, plan, scroller } = shot
  const start = scroller.scrollTop()
  await ports.camera.freezeView({})
  const added = await shootStrips(shot, markTail).finally(async () => {
    markTail(false)
    scroller.scrollTo(start)
    await afterFrames(SCROLL_FRAMES, ports.frames())
    await ports.camera.thawView({})
  })
  if (!added.ok) return added
  const joined = await ports.camera.stitchImage({})
  return joined.ok ? ok({ ...joined.value, isTruncated: plan.isTruncated }) : joined
}

function plannedShots(ports: ImageExportPorts, scroller: Scroller, band: Band | null): SlicePlan {
  return planSlices({
    contentHeight: scroller.contentHeight(),
    viewportHeight: scroller.viewportHeight(),
    maxHeight: ports.settings.maxHeight(),
    from: band?.top ?? 0,
    to: band?.bottom
  })
}

// The viewer the camera scrolls and the boxes it is cut from, or null
// where no viewer is there or it is not on screen.
function scrolledRegion(ports: ImageExportPorts): Pick<TallShot, 'region' | 'scroller'> | null {
  const scroller = cameraScroller.current()
  if (!scroller) return null
  const region = captureRegionOf({ viewport: scroller.viewportElement(), page: ports.page() })
  return region && { region, scroller }
}

// The tall shot to take, or null where one shot will do. Lines picked are
// always taken in strips: one shot starts at the top of the column, which
// is what a part of the view is not.
function tallShot(ports: ImageExportPorts, band: Band | null): TallShot | null {
  const scrolled = scrolledRegion(ports)
  if (!scrolled) return null
  const plan = plannedShots(ports, scrolled.scroller, band)
  const fewest = band ? 1 : 2
  return plan.slices.length >= fewest ? { ports, plan, ...scrolled } : null
}

// One shot where the whole view fits its pane, a pane at a time and a
// join where it does not.
export async function shootRegion(
  ...[ports, band, markTail]: [ImageExportPorts, Band | null, (isTail: boolean) => void]
): Promise<Shot> {
  const tall = tallShot(ports, band)
  if (tall) return shootTall(tall, markTail)
  // A short view, or a viewer with no scroller: the rect is already cut
  // to what is drawn.
  const rect = band ? null : captureRectOf(ports.page())
  return rect ? ports.camera.captureImage({ rect }) : err('no-view')
}
