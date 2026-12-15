import type { FrameWait } from './FrameWait'
import { isDoneWithin } from './isDoneWithin'

// Waits for what is read to be true: true once it is, false where the
// frames ran out first. What is already true costs no frame.
export async function isTrueWithin(read: () => unknown, wait: FrameWait = {}): Promise<boolean> {
  return Boolean(read()) || isDoneWithin(() => Boolean(read()), wait)
}
