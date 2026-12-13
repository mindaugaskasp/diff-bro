import { type ComputedRef, type Ref, computed, onScopeDispose, ref, watch } from 'vue'
import type { ScreenRect } from '../Domain/CoachMark/ScreenRect'
import type { Tip } from '../Domain/Tip/Tip'
import type { OnboardingStore } from './OnboardingStore'
import { useFrameFollow } from './useFrameFollow'

interface TipWiring {
  readonly measure: (selector: string) => ScreenRect | null
  readonly snippetCount: () => number
}

export interface TipRingView {
  readonly tip: ComputedRef<Tip | null>
  readonly rect: Ref<ScreenRect | null>
  readonly canShow: ComputedRef<boolean>
  readonly visible: ComputedRef<boolean>
}

function endOnAnyPress(shown: ComputedRef<Tip | null>, end: () => void): void {
  const press = (): void => {
    end()
  }
  watch(shown, (tip) => {
    if (tip) window.addEventListener('pointerdown', press, true)
    else window.removeEventListener('pointerdown', press, true)
  })
  onScopeDispose(() => {
    window.removeEventListener('pointerdown', press, true)
  })
}

const canShowOf = (tip: Tip | null, rect: ScreenRect | null, snippetCount: number): boolean => {
  const show = tip?.show
  if (!show) return false
  if (show.prepare === 'search') return true
  return show.prepare === 'snippets' ? snippetCount > 0 : rect !== null
}

// A tip's Show me: offered while its control can be shown, then rings it
// until the next press anywhere.
export function useTipRing(tour: OnboardingStore, wiring: TipWiring): TipRingView {
  const cardTip = computed(() => tour.tipOf(tour.tipCard))
  const shown = computed(() => tour.tipOf(tour.tipShowMe))
  const rect = ref<ScreenRect | null>(null)
  useFrameFollow(
    () => (shown.value ?? cardTip.value)?.show?.target ?? null,
    (selector) => {
      rect.value = wiring.measure(selector)
    },
    () => {
      rect.value = null
    }
  )
  endOnAnyPress(shown, () => {
    tour.endShowMe()
  })
  return {
    tip: shown,
    rect,
    canShow: computed(() => canShowOf(cardTip.value, rect.value, wiring.snippetCount())),
    visible: computed(() => shown.value !== null && rect.value !== null)
  }
}
