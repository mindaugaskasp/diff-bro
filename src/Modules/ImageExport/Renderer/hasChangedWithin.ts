import type { FrameWait } from './FrameWait'
import { isDoneWithin } from './isDoneWithin'

// Waits for what is read to differ from what it was when asked: true once
// it does, false where the frames ran out first. A viewer compares in the
// background and marks what changed only once that comes back, so no
// count of frames is safe: a shot taken early shows two files with
// nothing marked, which reads as no difference.
export async function hasChangedWithin(
  read: () => unknown,
  wait: FrameWait = {}
): Promise<boolean> {
  const before = read()
  return isDoneWithin(() => read() !== before, wait)
}
