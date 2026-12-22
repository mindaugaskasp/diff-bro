import type { Band } from '../Domain/Band'
import { afterFrames } from './afterFrames'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportState, Picture, Taken } from './ImageExportStore'
import { isTrueWithin } from './isTrueWithin'
import { takeShot } from './takeShot'

// Frames for what was just put on screen to be painted: the waiting preview
// before the drawing that blocks the page, its subject before the still frame.
const PAINT_FRAMES = 2
// Frames for the preview and the page put back under it to be drawn before the still lifts.
const SETTLE_FRAMES = 4
// The most a picture waits for the one before it to lift its still frame.
const TURN_FRAMES = 300

export interface Sitting {
  readonly label: Pick<Picture, 'id' | 'name' | 'subject'>
  // The part of the view to take; null for the whole of it.
  readonly band: Band | null
  readonly failure: string
  // Fetches the subject without drawing it; answers what to say where it will not open.
  readonly read: () => Promise<string | null>
  // Puts the subject on screen and waits for it to be drawn; answers what to say where it cannot be.
  readonly pose: () => Promise<string | null>
  readonly strike: () => void
}

type Outcome = Taken | string

// Read afresh each time: the person may close the preview during any wait.
const isAwaited = (self: ImageExportState): boolean => self.isPending

// The preview is painted before its subject is: opening one blocks the
// page, and a preview set in the same turn would only show with the picture.
// The read comes before those frames, so one that fails closes a preview not yet painted.
async function poseUnderPreview(
  ...[self, ports, sitting]: [ImageExportState, ImageExportPorts, Sitting]
): Promise<string | null> {
  const unread = await sitting.read()
  if (unread !== null) return unread
  await afterFrames(PAINT_FRAMES, ports.frames())
  if (!isAwaited(self)) return sitting.failure
  const refusal = await sitting.pose()
  await afterFrames(PAINT_FRAMES, ports.frames())
  return isAwaited(self) ? refusal : sitting.failure
}

// The still frame shows the waiting preview while the page under it is photographed without it.
async function exposure(
  ...[self, ports, sitting]: [ImageExportState, ImageExportPorts, Sitting]
): Promise<Outcome> {
  const refusal = await poseUnderPreview(self, ports, sitting)
  if (refusal !== null) return refusal
  await ports.camera.freezeView({})
  return (await takeShot(self, ports, sitting.band)) ?? sitting.failure
}

// A preview closed while its picture was taken gets neither the picture nor a notice.
function settle(
  ...[self, ports, outcome]: [ImageExportState, ImageExportPorts, Picture | string]
): void {
  const isWanted = isAwaited(self)
  Object.assign(self, { isPending: false })
  if (!isWanted) void ports.camera.forgetImage({})
  else if (typeof outcome === 'string') ports.notify(outcome)
  else Object.assign(self, { picture: outcome })
}

// One walk at a time: a second would meet the first's still frame, and lose it mid-shot.
async function isTurnTaken(self: ImageExportState, ports: ImageExportPorts): Promise<boolean> {
  const wait = { frames: TURN_FRAMES, frameSource: ports.frames() }
  while (self.isTaking) {
    if (!(await isTrueWithin(() => !self.isTaking, wait))) return false
  }
  return true
}

// The preview opens at once; the still frame lifts last, over the preview
// holding its picture or the page put back.
export async function takePicture(
  ...[self, ports, sitting]: [ImageExportState, ImageExportPorts, Sitting]
): Promise<void> {
  if (self.isTaking && !(await isTurnTaken(self, ports))) return
  Object.assign(self, { isTaking: true, isPending: true, picture: null })
  try {
    const outcome = await exposure(self, ports, sitting)
      .catch(() => sitting.failure)
      .finally(sitting.strike)
    settle(self, ports, typeof outcome === 'string' ? outcome : { ...sitting.label, ...outcome })
    await afterFrames(SETTLE_FRAMES, ports.frames())
  } finally {
    Object.assign(self, { isPending: false })
    await ports.camera.thawView({})
    Object.assign(self, { isTaking: false })
  }
}
