import { createOnboardingStore } from '../../Modules/Onboarding/renderer'
import { EXAMPLE_TAG } from '../../Modules/Snippets/renderer'
import { tabContents } from '../../Modules/Tabs/renderer'
import { loadPersistedJson, savePersisted } from '../../renderer/src/persist.js'
import { onboardingShell } from './onboardingShell'
import { openTourSample } from './openTourSample'
import { prepareTip } from './prepareTip'
import { prepareTour } from './prepareTour'
import { useSnippetStore } from './useSnippetStore'
import { useTabsStore } from './useTabsStore'
import { useVaultStore } from './useVaultStore'

// What the loader returns where no file is, told apart from any file.
const NONE = {}

// A window with no bridge to main, as a test's is, runs no version.
const appVersion = (): string => {
  const bridge: unknown = Reflect.get(window, 'api')
  const version: unknown =
    typeof bridge === 'object' && bridge ? Reflect.get(bridge, 'appVersion') : null
  return typeof version === 'string' ? version : '0.0.0'
}

export const useOnboardingStore = createOnboardingStore({
  progress: {
    fileContents: (): unknown => {
      const file: unknown = loadPersistedJson('onboarding', NONE)
      return file === NONE ? null : file
    },
    store: (text): void => {
      savePersisted('onboarding', text)
    },
    library: () => ({
      diffs: useVaultStore().entries.length,
      snippets: useSnippetStore().entries,
      exampleTag: EXAMPLE_TAG
    })
  },
  appVersion,
  openSample: openTourSample,
  fillTab: (tabId, text): void => {
    tabContents.fill(tabId, text)
  },
  prepareTour,
  prepareTip,
  window: {
    showStart: (): void => {
      useTabsStore().showStart()
    },
    closeSettings: (): void => {
      onboardingShell().showSettingsDialog = false
    },
    openSettings: (page): void => {
      Object.assign(onboardingShell(), { settingsTab: page, showSettingsDialog: true })
    },
    setFillDates: (isOn): void => {
      onboardingShell().prefillFillDates = isOn
    }
  }
})
