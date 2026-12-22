import { nextTick } from 'vue'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const SWITCHING = 'data-theme-switching'

const latest: { fade: ViewTransition | null } = { fade: null }

function canCrossFade(): boolean {
  if (typeof Reflect.get(document, 'startViewTransition') !== 'function') return false
  const media: unknown = Reflect.get(window, 'matchMedia')
  return typeof media !== 'function' || !window.matchMedia(REDUCED_MOTION).matches
}

// The page repaints in its new theme as one cross-fade. Meanwhile every control's
// own transition is held at zero, or each would lag the repaint by its duration.
export function crossFadeTheme(theme: string, show: () => void): void {
  const shown = document.documentElement.dataset['theme']
  if (shown === undefined || shown === theme || !canCrossFade()) {
    show()
    return
  }
  const fade = document.startViewTransition(async () => {
    document.body.setAttribute(SWITCHING, '')
    show()
    await nextTick()
  })
  latest.fade = fade
  const release = (): void => {
    if (latest.fade === fade) document.body.removeAttribute(SWITCHING)
  }
  fade.ready.catch(release)
  fade.finished.then(release, release)
}
