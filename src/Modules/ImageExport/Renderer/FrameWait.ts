import type { FrameSource } from './FrameSource'

export interface FrameWait {
  // The most frames to wait before giving up.
  readonly frames?: number | undefined
  readonly frameSource?: FrameSource | undefined
}
