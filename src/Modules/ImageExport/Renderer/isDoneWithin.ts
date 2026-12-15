import type { FrameWait } from './FrameWait'

const MOST_FRAMES = 240

// Asks on each frame, and on one at the least: true once it is done,
// false where the frames ran out first.
export async function isDoneWithin(isDone: () => boolean, wait: FrameWait): Promise<boolean> {
  const { frames = MOST_FRAMES, frameSource = window } = wait
  return new Promise((resolve) => {
    let left = Math.max(1, frames)
    const step = (): void => {
      left -= 1
      if (isDone()) resolve(true)
      else if (left <= 0) resolve(false)
      else frameSource.requestAnimationFrame(step)
    }
    frameSource.requestAnimationFrame(step)
  })
}
