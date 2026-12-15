import type { FrameWait } from './FrameWait'
import { isDoneWithin } from './isDoneWithin'

// No frame count is safe: a viewer marks changes only once its background compare returns.
export async function hasChangedWithin(
  read: () => unknown,
  wait: FrameWait = {}
): Promise<boolean> {
  const before = read()
  return isDoneWithin(() => read() !== before, wait)
}
