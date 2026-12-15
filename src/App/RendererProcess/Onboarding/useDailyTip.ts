import { useDailyTipCard } from '../../../Modules/Onboarding/renderer'
import { onboardingShell } from './onboardingShell'
import { useOnboardingStore } from './useOnboardingStore'

export function useDailyTip(): ReturnType<typeof useDailyTipCard> {
  return useDailyTipCard(useOnboardingStore(), {
    isDialogOpen: () => onboardingShell().hasOpenDialog
  })
}
