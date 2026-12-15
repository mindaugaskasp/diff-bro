import { type ScreenRect, measureTarget, useTipRing } from '../../../Modules/Onboarding/renderer'
import { useOnboardingStore } from './useOnboardingStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'

export function useTipShowMe({
  measure = measureTarget
}: { readonly measure?: (selector: string) => ScreenRect | null } = {}): ReturnType<
  typeof useTipRing
> {
  return useTipRing(useOnboardingStore(), {
    measure,
    snippetCount: () => useSnippetStore().entries.length
  })
}
