import type { OnboardingStore } from '../../../Modules/Onboarding/renderer'
import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import { watch } from 'vue'
import { isTourWaiting } from './isTourWaiting'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'

const isOnSnippet = (
  side: { readonly snippetId?: unknown } | null,
  id: string | undefined
): boolean => side?.snippetId === id

// Both versions side by side, in the tour's own tab.
function watchDropped(tour: OnboardingStore): void {
  const tabs = useTabsStore()
  const comparison = useDiffStore()
  watch(
    () =>
      isTourWaiting(tour, 'diagram-dropped') &&
      tabs.activeId === tour.tourTabId &&
      isOnSnippet(comparison.left, tour.examples?.example) &&
      isOnSnippet(comparison.right, tour.examples?.v2),
    (isDropped) => {
      if (isDropped) tour.advance('diagram-dropped')
    }
  )
}

// The Diagrams tour moves on as its example is opened, compared, and the
// second version dropped beside it.
export function watchDiagramsTour(tour: OnboardingStore): void {
  const tabs = useTabsStore()
  const comparison = useDiffStore()
  const example = (): string | undefined => tour.examples?.example
  watch(
    () =>
      isTourWaiting(tour, 'diagram-opened') &&
      isSnippetTab(tabs.activeTab) &&
      tabs.activeTab?.snippet?.id === example()
        ? tabs.activeId
        : null,
    (id) => {
      if (id !== null) tour.noteTourTab(id, 'diagram-opened')
    }
  )
  watch(
    () =>
      isTourWaiting(tour, 'diagram-compared') &&
      !isSnippetTab(tabs.activeTab) &&
      comparison.left?.snippetId === example()
        ? tabs.activeId
        : null,
    (id) => {
      if (id !== null) tour.noteTourTab(id, 'diagram-compared')
    }
  )
  watchDropped(tour)
}
