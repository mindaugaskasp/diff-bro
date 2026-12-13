// Keeps the tab strip's overflow state in step with its contents, so the
// chevrons appear exactly when there is something off-screen, and keeps the
// active tab in view. The arithmetic is pure (utils/tabStrip).
import { isOverflowing } from '../../../Modules/Tabs/renderer'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

/**
 * @param {import('vue').Ref<HTMLElement|null>} track
 * @param {() => string} activeId
 */
export function useTabOverflow(track, activeId) {
  const overflowing = ref(false)
  const measure = () => (overflowing.value = isOverflowing(track.value))

  // Stepping to a tab has to bring it into view, or the strip walks somewhere
  // the reader cannot see.
  const revealActive = () => {
    track.value
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    measure()
  }

  let observer = null
  onMounted(() => {
    measure()
    // A narrower track (the actions beside it changed, the chevrons appeared)
    // can leave the active tab half under the edge.
    observer = new ResizeObserver(revealActive)
    if (track.value) observer.observe(track.value)
  })
  onBeforeUnmount(() => observer?.disconnect())
  // Post-flush, not a frame later: in between, the tab read as active yet off-screen (#223).
  watch(activeId, revealActive, { flush: 'post' })

  return { overflowing, measure, revealActive }
}
