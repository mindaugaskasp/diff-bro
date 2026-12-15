import type { Scroller } from './Scroller'

let registered: Scroller | null = null

// The one viewer the camera may scroll: a viewer registers itself when it
// is mounted and takes itself back when it goes.
export const cameraScroller = {
  register: (scroller: Scroller | null): void => {
    registered = scroller
  },
  current: (): Scroller | null => registered
}
