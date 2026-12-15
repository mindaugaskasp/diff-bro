import { type Ref, onBeforeUnmount, onMounted } from 'vue'
import { cameraScroller } from './cameraScroller'
import { elementScroller } from './elementScroller'
import type { Scroller } from './Scroller'

// Offers a viewer's scrolling box to the camera for as long as the viewer
// is mounted. When it goes it hands back whatever was there before and
// not nothing: a stage sits over a viewer that stays mounted and never
// offers itself again.
export function useCaptureRegion(box: Ref<Element | null>): void {
  let before: Scroller | null = null
  onMounted(() => {
    before = cameraScroller.current()
    cameraScroller.register(elementScroller(() => box.value))
  })
  onBeforeUnmount(() => {
    cameraScroller.register(before)
  })
}
