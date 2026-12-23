import { type Ref, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { RowViewport } from './RowViewport'
import { scrollBoxOf } from './scrollBoxOf'

// The rows' own height: TagSection.css holds every row to it.
const ROW_HEIGHT_TOKEN = '--row-h-2'

const tokenPx = (element: Element, token: string): number =>
  Number.parseFloat(getComputedStyle(element).getPropertyValue(token)) || 0

// One observer for the tree and everything around it up to the box: a
// change above the tree moves its lists without scrolling anything.
function followBox(...[box, tree, measure]: [Element, Element, () => void]): () => void {
  box.addEventListener('scroll', measure, { passive: true })
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
  for (let around: Element | null = tree; around; around = around.parentElement) {
    observer?.observe(around)
    if (around === box) break
  }
  return () => {
    box.removeEventListener('scroll', measure)
    observer?.disconnect()
  }
}

const idle = (): void => undefined

// Measures the box a tree of lists scrolls in, once for all of them.
export function useRowViewport(tree: Readonly<Ref<HTMLElement | null>>): RowViewport {
  const frame = shallowRef<{ top: number; height: number } | null>(null)
  const rowHeight = ref(0)
  const width = ref(0)
  let detach = idle
  const attach = (root: HTMLElement | null): void => {
    detach()
    const box = root ? scrollBoxOf(root) : null
    if (!root || !box) return
    const measure = (): void => {
      width.value = root.clientWidth
      frame.value = { top: box.getBoundingClientRect().top, height: box.clientHeight }
    }
    rowHeight.value = tokenPx(root, ROW_HEIGHT_TOKEN)
    detach = followBox(box, root, measure)
    measure()
  }
  watch(tree, attach, { immediate: true, flush: 'post' })
  onBeforeUnmount(() => {
    detach()
  })
  return { frame, rowHeight, width }
}
