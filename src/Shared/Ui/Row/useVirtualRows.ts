import {
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  ref,
  toValue,
  watch
} from 'vue'
import { type RowWindow, rowWindow } from '../../Kernel/rowWindow'

// The box a list scrolls in.
type ScrollBox = Element

type Measure = MaybeRefOrGetter<number | null | undefined>

// Listens to a box for as long as it is the one in use.
function watchBox(element: Ref<ScrollBox | null>, measure: () => void): () => void {
  let attached: ScrollBox | null = null
  let observer: ResizeObserver | null = null
  const detach = (): void => {
    attached?.removeEventListener('scroll', measure)
    observer?.disconnect()
    ;[attached, observer] = [null, null]
  }
  const attach = (box: ScrollBox | null): void => {
    detach()
    if (!box) return
    box.addEventListener('scroll', measure, { passive: true })
    attached = box
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(measure)
      observer.observe(box)
    }
    measure()
  }
  watch(element, attach, { immediate: true, flush: 'post' })
  return detach
}

// Only the part of a long list that is in view is drawn, with padding
// standing in for the rest so that the scrollbar still measures the whole.
// The scroll position and the height of the box are both followed: a pane
// that is resized, or shown again by a tab switch, must be windowed again.
// Every row is exactly the row height.
export function useVirtualRows(
  ...[element, total, rowHeight]: [Ref<ScrollBox | null>, Measure, Measure]
): ComputedRef<RowWindow> {
  const scrollTop = ref(0)
  const viewportHeight = ref(0)
  const count = computed(() => toValue(total) ?? 0)
  const measure = (): void => {
    const box = element.value
    if (!box) return
    scrollTop.value = box.scrollTop
    viewportHeight.value = box.clientHeight
  }
  const detach = watchBox(element, measure)
  // A new list scrolls its box back to the top, and the position kept is
  // from the old one.
  watch(count, measure, { flush: 'post' })
  if (getCurrentInstance()) onBeforeUnmount(detach)
  return computed(() =>
    rowWindow({
      total: count.value,
      rowHeight: toValue(rowHeight) ?? 0,
      scrollTop: scrollTop.value,
      viewportHeight: viewportHeight.value
    })
  )
}
