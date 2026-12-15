// What paints frames: the window, or a stand-in.
export interface FrameSource {
  requestAnimationFrame: (step: () => void) => unknown
}
