import { afterFrames } from './afterFrames'
import { cameraScroller } from './cameraScroller'
import { hasChangedWithin } from './hasChangedWithin'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportActions, ImageExportSelf, ShotRequest, Taken } from './ImageExportStore'
import { playShutter } from './playShutter'
import { shootRegion } from './shootRegion'

// Frames for a viewer to lay out and colour what it was just given.
const CAPTURE_FRAMES = 4

type Shooting = Pick<ImageExportActions, 'shoot'>

// Only a comparison just put on screen is drawn afresh, and that must
// land before the shot. Waiting where none is coming would only spend the
// frames.
async function awaitDrawn(ports: ImageExportPorts, asked: ShotRequest): Promise<void> {
  const frameSource = ports.frames()
  if (asked.shouldAwaitRedraw === true) {
    await hasChangedWithin(ports.comparison().revision, { frameSource })
  }
  await afterFrames(CAPTURE_FRAMES, frameSource)
}

const hiddenColumns = (): number => cameraScroller.current()?.hiddenColumns?.() ?? 0

// Waits for the view to be drawn, then takes it; null where it could not
// be taken, or the camera itself failed.
async function takenOf(
  ...[ports, asked, markTail]: [ImageExportPorts, ShotRequest, (isTail: boolean) => void]
): Promise<Taken | null> {
  try {
    await awaitDrawn(ports, asked)
    const taken = await shootRegion(ports, asked.band ?? null, markTail)
    return taken.ok ? { ...taken.value, hiddenColumns: hiddenColumns() } : null
  } catch {
    return null
  }
}

export function shotActions(ports: ImageExportPorts): Shooting & ThisType<ImageExportSelf> {
  return {
    // Whatever happens the app comes back into view: left hidden, its
    // notices would stay hidden for the rest of the session.
    async shoot(asked = {}): Promise<Taken | null> {
      this.isCapturing = true
      playShutter({ isEnabled: ports.settings.isShutterOn() })
      const markTail = (isTail: boolean): void => {
        this.isCapturingTail = isTail
      }
      return takenOf(ports, asked, markTail).finally(() => {
        this.isCapturing = false
      })
    }
  }
}
