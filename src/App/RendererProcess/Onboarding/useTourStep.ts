import { type ScreenRect, measureTarget, useCoachMark } from '../../../Modules/Onboarding/renderer'
import { useOnboardingStore } from './useOnboardingStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { watchDiagramsTour } from './watchDiagramsTour'
import { watchSample } from './watchSample'
import { watchSearch } from './watchSearch'
import { watchSnippetsTour } from './watchSnippetsTour'
import { watchTourTab } from './watchTourTab'

// Drives the running tour: each step advances on its own event, closing
// the tab a step needs ends it as skipped, and the coach mark follows its
// target. Escape is deliberately not handled.
export function useTourStep({
  measure = measureTarget
}: { readonly measure?: (selector: string) => ScreenRect | null } = {}): ReturnType<
  typeof useCoachMark
> {
  const tour = useOnboardingStore()
  tour.init()
  watchSample(tour)
  watchSearch(tour)
  watchSnippetsTour(tour)
  watchDiagramsTour(tour)
  watchTourTab(tour)
  return useCoachMark(tour, { measure, activeTabId: () => useTabsStore().activeId })
}
