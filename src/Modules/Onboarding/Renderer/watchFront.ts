import { onScopeDispose } from 'vue'
import type { OnboardingStore } from './OnboardingStore'

// The window coming to the front, on focus or on being shown again.
export function watchFront(tour: Pick<OnboardingStore, 'noteFront' | 'today'>): void {
  const front = (): void => {
    tour.noteFront(tour.today())
  }
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') front()
  }
  window.addEventListener('focus', front)
  document.addEventListener('visibilitychange', onVisible)
  onScopeDispose(() => {
    window.removeEventListener('focus', front)
    document.removeEventListener('visibilitychange', onVisible)
  })
  if (document.hasFocus()) front()
}
