import type { Tour } from '../Domain/Tour/Tour'
import type { ComputedRef } from 'vue'

export interface ReleaseCardView {
  readonly cardTours: ComputedRef<Tour[]>
  // The tour of a card offering one.
  readonly single: ComputedRef<Tour | null>
  // The newest release the card speaks for.
  readonly version: ComputedRef<string>
  readonly visible: ComputedRef<boolean>
}
