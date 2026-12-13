import { type OnboardingStore, isSampleFound } from '../../../Modules/Onboarding/renderer'
import { watch } from 'vue'
import { onboardingShell } from './onboardingShell'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useVaultStore } from '../Vault/useVaultStore'

// The core tour ends once the search narrows to the saved sample.
export function watchSearch(tour: OnboardingStore): void {
  const shell = onboardingShell()
  const settings = useSettingsStore()
  const vault = useVaultStore()
  watch(
    () =>
      isSampleFound({
        query: shell.sidebarQuery,
        panel: settings.sidebarPanel,
        name: vault.entries.find((entry) => entry.id === tour.sampleEntryId)?.name ?? ''
      }),
    (isFound) => {
      if (isFound) tour.advance('sample-found')
    }
  )
}
