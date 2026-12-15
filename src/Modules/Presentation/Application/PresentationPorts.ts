// The asking window's full screen, as the platform holds it. A page with no
// window round it is never full screen.
export interface PresentationPorts {
  readonly isFullScreen: (caller: unknown) => boolean
  // Only a boolean sets it.
  readonly setFullScreen: (caller: unknown, wanted: unknown) => void
}
