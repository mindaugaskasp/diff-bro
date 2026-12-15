import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import type { CardSize } from '../Domain/CardSize'
import { cardPixels } from '../Domain/cardPixels'
import { cardSizeForQuery } from '../Domain/cardSizeForQuery'
import type { Size } from '../Domain/Geometry'

export interface CardSizing {
  readonly isCompact: () => boolean
  readonly fullSize: () => Size
  readonly fit: (size: Size) => void
}

interface Watched {
  readonly query: Ref<string>
  readonly rowCount: ComputedRef<number>
  readonly isAway: ComputedRef<boolean>
}

export interface CardSizeState {
  readonly size: Ref<CardSize>
  readonly isCompact: Ref<boolean>
  readonly pixels: ComputedRef<Size>
  readonly start: (hasWork: boolean) => void
  readonly showFull: () => void
  readonly collapse: () => void
}

// Only an emptying field collapses: a fold opening on the shelf changes the rows too.
function followTyping(
  watched: Watched,
  card: { readonly size: Ref<CardSize>; readonly settle: (next: CardSize) => void }
): void {
  watch([watched.query, watched.rowCount], ([typed], [before]) => {
    const isEmpty = typed.trim() === ''
    if (watched.isAway.value || (isEmpty && before.trim() === '')) return
    card.settle(cardSizeForQuery(card.size.value, { rows: watched.rowCount.value, isEmpty }))
  })
  watch(watched.isAway, (isAway) => {
    if (isAway) card.settle({ kind: 'full' })
  })
}

function fitWindow(pixels: ComputedRef<Size>, sizing: CardSizing): void {
  watch(
    pixels,
    (fitted) => {
      sizing.fit(fitted)
    },
    { immediate: true }
  )
}

export function useCardSize(sizing: CardSizing, watched: Watched): CardSizeState {
  const isCompact = ref(sizing.isCompact())
  const size = ref<CardSize>({ kind: isCompact.value ? 'bare' : 'full' })
  const pixels = computed(() => cardPixels(size.value, sizing.fullSize()))
  const settle = (next: CardSize): void => {
    size.value = isCompact.value ? next : { kind: 'full' }
  }
  followTyping(watched, { size, settle })
  fitWindow(pixels, sizing)
  return {
    size,
    isCompact,
    pixels,
    start: (hasWork): void => {
      isCompact.value = sizing.isCompact()
      settle(hasWork ? { kind: 'full' } : { kind: 'bare' })
    },
    showFull: (): void => {
      settle({ kind: 'full' })
    },
    collapse: (): void => {
      settle({ kind: 'bare' })
    }
  }
}
