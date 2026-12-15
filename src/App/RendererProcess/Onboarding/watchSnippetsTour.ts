import type { OnboardingStore } from '../../../Modules/Onboarding/renderer'
import { parseTemplateVars } from '../../../Modules/Snippets/renderer'
import { isSnippetTab, tabContents } from '../../../Modules/Tabs/renderer'
import { watch } from 'vue'
import { onboardingShell } from './onboardingShell'
import { isTourWaiting } from './isTourWaiting'
import { useTabsStore } from '../Tabs/useTabsStore'

type Tab = ReturnType<typeof useTabsStore>['tabs'][number]

const isTypedBlank = (tab: Tab | undefined): boolean =>
  tab?.dirty === true && parseTemplateVars(tabContents.of(tab.id)?.content).length > 0

const isNewSnippetTab = (tab: Tab): boolean => isSnippetTab(tab) && !tab.snippet?.id

// Only a tab that appears while the step waits: a draft already open does
// not count.
function watchOpened(tour: OnboardingStore): void {
  const tabs = useTabsStore()
  watch(
    () => (isTourWaiting(tour, 'snippet-opened') ? tabs.tabs.filter(isNewSnippetTab) : null),
    (now, before) => {
      const opened = before ? now?.find((tab) => !before.includes(tab)) : undefined
      if (opened) tour.noteTourTab(opened.id, 'snippet-opened')
    }
  )
}

// The reader is not reactive until the document mounts, so it waits for a
// dirty tab.
function watchBlank(tour: OnboardingStore): void {
  const tabs = useTabsStore()
  const tourTab = (): Tab | undefined => tabs.tabs.find((tab) => tab.id === tour.tourTabId)
  watch(
    () => isTourWaiting(tour, 'snippet-blank') && isTypedBlank(tourTab()),
    (isTyped) => {
      if (isTyped) tour.advance('snippet-blank')
    }
  )
  watch(
    () => (isTourWaiting(tour, 'snippet-saved') ? (tourTab()?.snippet?.id ?? null) : null),
    (id) => {
      if (id) tour.noteSnippetSaved(id)
    }
  )
}

// The Snippets tour moves on as its snippet is opened, given a blank,
// saved and filled in.
export function watchSnippetsTour(tour: OnboardingStore): void {
  const shell = onboardingShell()
  watchOpened(tour)
  watchBlank(tour)
  watch(
    () => shell.lastSnippetFill,
    (fill) => {
      if (isTourWaiting(tour, 'snippet-filled') && fill?.snippetId === tour.snippetId) {
        tour.advance('snippet-filled')
      }
    }
  )
}
