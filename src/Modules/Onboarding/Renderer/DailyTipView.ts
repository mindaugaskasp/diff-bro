import type { Tip } from '../Domain/Tip/Tip'
import type { ComputedRef, Ref } from 'vue'

export interface DailyTipView {
  readonly tip: ComputedRef<Tip | null>
  readonly visible: ComputedRef<boolean>
  readonly top: Ref<number>
}
