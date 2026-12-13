import { type OnboardingStore, isSampleOnScreen } from '../../../Modules/Onboarding/renderer'
import { watch } from 'vue'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'

// The sample edited into something else is no longer the tour's.
function releaseSampleTab(tour: OnboardingStore): void {
  const tab = useTabsStore().activeTab
  const { sample } = tour
  if (tab?.sample === true && sample && !isSampleOnScreen(useDiffStore(), sample.files)) {
    tab.sample = false
  }
}

// A comparison of one's own, with both sides, takes the offer away.
function noteOwnComparison(tour: OnboardingStore): void {
  const comparison = useDiffStore()
  const isBothSides = comparison.left !== null && comparison.right !== null
  if (isBothSides && useTabsStore().activeTab?.sample !== true) tour.noteOwnComparison()
}

// The sample tab saved moves the core tour on; closed before the last
// step, it ends the tour.
export function watchSample(tour: OnboardingStore): void {
  const tabs = useTabsStore()
  const comparison = useDiffStore()
  const sampleTab = (): (typeof tabs.tabs)[number] | null =>
    tabs.tabs.find((tab) => tab.id === tour.sample?.tabId && tab.sample === true) ?? null
  watch(
    () => (tour.isRunning ? (sampleTab()?.entryId ?? null) : null),
    (id) => {
      if (id) tour.noteSampleSaved(id)
    }
  )
  watch(
    () => tour.isRunning && tour.sample !== null && sampleTab() === null,
    (isGone) => {
      if (isGone && tour.stepNumber < tour.stepCount) tour.skip()
    }
  )
  watch(
    () => [comparison.left, comparison.right],
    () => {
      releaseSampleTab(tour)
      noteOwnComparison(tour)
    }
  )
}
