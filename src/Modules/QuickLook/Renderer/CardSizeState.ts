import type { CardSize } from '../Domain/CardSize'
import type { Size } from '../Domain/Size'
import type { ComputedRef, Ref } from 'vue'

export interface CardSizeState {
  readonly size: Ref<CardSize>
  readonly isCompact: Ref<boolean>
  readonly pixels: ComputedRef<Size>
  readonly start: (hasWork: boolean) => void
  readonly showFull: () => void
  readonly collapse: () => void
}
