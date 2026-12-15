import type { OnboardingStore } from '../../../Modules/Onboarding/renderer'
import { watch } from 'vue'
import { useTabsStore } from '../Tabs/useTabsStore'

// Closing the tab a later tour's step happens in skips the tour.
export function watchTourTab(tour: OnboardingStore): void {
  const tabs = useTabsStore()
  watch(
    () =>
      tour.running?.id !== 'core' &&
      tour.step?.onTab === true &&
      tour.tourTabId !== null &&
      !tabs.tabs.some((tab) => tab.id === tour.tourTabId),
    (isGone) => {
      if (isGone) tour.skip()
    }
  )
}
