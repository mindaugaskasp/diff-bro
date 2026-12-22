import {
  type ComputedRef,
  type Ref,
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue'
import { fittingTagCount } from '../../Domain/Tag/fittingTagCount'
import { TAGS_BEFORE_MORE } from '../../Domain/Tag/tagsBeforeMore'
import { tagRoomOf } from './tagRoomOf'
import type { TagRoom } from '../../Domain/Tag/TagRoom'

interface FittedRow {
  readonly meta: Readonly<Ref<HTMLElement | null>>
  readonly tags: () => readonly string[]
  // Whatever the line draws: a change in it is a reason to fit again.
  readonly signature: () => string
  // The row's width, when its list measures it once for every row.
  readonly width?: () => number | undefined
}

type Measure = (meta: HTMLElement) => TagRoom

function fittedCount(row: FittedRow, measure: Measure): number {
  const meta = row.meta.value
  const drawn = Math.min(row.tags().length, TAGS_BEFORE_MORE)
  return meta && drawn > 0 ? fittingTagCount(measure(meta), row.tags().length - drawn) : drawn
}

// While `fitted` is null the three-tag rule alone draws the line, to be
// measured before the frame is painted.
export function useTagFit(
  row: FittedRow,
  measure: Measure = tagRoomOf
): { shown: ComputedRef<readonly string[]>; more: ComputedRef<number> } {
  const fitted = ref<number | null>(null)
  const refit = (): void => {
    fitted.value = null
    void nextTick(() => {
      fitted.value = fittedCount(row, measure)
    })
  }
  const width = (): number | undefined => row.width?.()
  // A list that measures its rows spares each of them an observer of its own.
  const observer =
    width() === undefined && typeof ResizeObserver === 'function' ? new ResizeObserver(refit) : null
  onMounted(() => {
    fitted.value = fittedCount(row, measure)
    if (row.meta.value) observer?.observe(row.meta.value)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
  })
  watch([row.signature, width], refit)
  const shown = computed(() => row.tags().slice(0, fitted.value ?? TAGS_BEFORE_MORE))
  return { shown, more: computed(() => row.tags().length - shown.value.length) }
}
