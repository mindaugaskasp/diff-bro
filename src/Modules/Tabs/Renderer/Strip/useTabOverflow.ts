import { type Ref, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { isOverflowing as hasHiddenTabs } from '../../Domain/Strip/isOverflowing'

// Keeps what the strip knows of its overflow in step with what it
// holds, so the arrows show exactly when a tab is off screen, and keeps
// the tab in front in view.
export function useTabOverflow(
  track: Ref<HTMLElement | null>,
  activeKey: () => string
): { isOverflowing: Ref<boolean>; measure: () => void; revealActive: () => void } {
  const isOverflowing = ref(false)
  const measure = (): void => {
    isOverflowing.value = hasHiddenTabs(track.value)
  }
  // Stepping to a tab has to bring it into view, or the strip walks
  // where the reader cannot see.
  const revealActive = (): void => {
    track.value
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    measure()
  }
  // A narrower track can leave the tab in front half under the edge.
  const observer = new ResizeObserver(revealActive)
  onMounted(() => {
    measure()
    if (track.value) observer.observe(track.value)
  })
  onBeforeUnmount(() => {
    observer.disconnect()
  })
  // After the flush and not a frame later: in between, the tab read as
  // in front and was off screen.
  watch(activeKey, revealActive, { flush: 'post' })
  return { isOverflowing, measure, revealActive }
}
