import type { Ref } from 'vue'

export interface ClickThroughPorts {
  readonly pointer: (isOverCard: boolean) => void
  readonly dismiss: () => void
}

// A press beside the card can land before main has let the pointer through.
export function useClickThrough(
  card: Readonly<Ref<HTMLElement | null>>,
  ports: ClickThroughPorts
): {
  onMove: (moved: MouseEvent) => void
  onPress: (pressed: MouseEvent) => void
  forget: () => void
} {
  let isLastOver: boolean | null = null
  const isOver = (event: MouseEvent): boolean =>
    card.value !== null && event.composedPath().includes(card.value)
  return {
    onMove: (moved): void => {
      const isOverCard = isOver(moved)
      if (isOverCard === isLastOver) return
      isLastOver = isOverCard
      ports.pointer(isOverCard)
    },
    onPress: (pressed): void => {
      if (!isOver(pressed)) ports.dismiss()
    },
    // Main takes the pointer back on each summons, so the next move is news.
    forget: (): void => {
      isLastOver = null
    }
  }
}
