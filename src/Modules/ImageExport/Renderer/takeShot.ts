import type { Band } from '../Domain/Band'
import { afterFrames } from './afterFrames'
import { cameraScroller } from './cameraScroller'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportState, Taken } from './ImageExportStore'
import { playShutter } from './playShutter'
import { shootRegion } from './shootRegion'

// Frames for the app to leave its own picture, and a viewer to colour what it was given.
const CAPTURE_FRAMES = 4

const hiddenColumns = (): number => cameraScroller.current()?.hiddenColumns?.() ?? 0

// Null where main refused. The app comes back into view whatever happens:
// left hidden, its notices would stay hidden for the rest of the session.
export async function takeShot(
  ...[self, ports, band]: [ImageExportState, ImageExportPorts, Band | null]
): Promise<Taken | null> {
  Object.assign(self, { isCapturing: true })
  playShutter({ isEnabled: ports.settings.isShutterOn() })
  const markTail = (isTail: boolean): void => {
    Object.assign(self, { isCapturingTail: isTail })
  }
  try {
    await afterFrames(CAPTURE_FRAMES, ports.frames())
    const taken = await shootRegion(ports, band, markTail)
    return taken.ok ? { ...taken.value, hiddenColumns: hiddenColumns() } : null
  } finally {
    Object.assign(self, { isCapturing: false })
  }
}
