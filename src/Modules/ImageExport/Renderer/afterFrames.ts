import type { FrameSource } from './FrameSource'

// Resolves once the page has painted that many more times, and once at
// the least. A viewer lays out and colours its text after it is given
// it, so what was just put on screen needs a few frames to be there.
export async function afterFrames(frames: number, frameSource: FrameSource): Promise<void> {
  return new Promise((resolve) => {
    let left = Math.max(1, frames)
    const step = (): void => {
      left -= 1
      if (left <= 0) resolve()
      else frameSource.requestAnimationFrame(step)
    }
    frameSource.requestAnimationFrame(step)
  })
}
