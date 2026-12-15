import { useReleaseCard } from '../../../Modules/Onboarding/renderer'
import { onboardingShell } from './onboardingShell'
import { useOnboardingStore } from './useOnboardingStore'

export function useReleaseOffer(): ReturnType<typeof useReleaseCard> {
  return useReleaseCard(useOnboardingStore(), {
    isDialogOpen: () => onboardingShell().hasOpenDialog
  })
}
