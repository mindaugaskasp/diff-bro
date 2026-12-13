import { useEditorFontStore } from './useEditorFontStore'
import { useEmailStore } from '../Mail/useEmailStore'
import { useOnboardingStore } from '../Onboarding/useOnboardingStore'
import { useSettingsStore } from './useSettingsStore'
import { useUiStore } from '../Window/useUiStore'

// The stores a Settings control edits.
export interface DraftStores {
  readonly settings: ReturnType<typeof useSettingsStore>
  readonly font: ReturnType<typeof useEditorFontStore>
  readonly email: ReturnType<typeof useEmailStore>
  readonly tour: ReturnType<typeof useOnboardingStore>
  readonly shell: ReturnType<typeof useUiStore>
}

export const draftStores = (): DraftStores => ({
  settings: useSettingsStore(),
  font: useEditorFontStore(),
  email: useEmailStore(),
  tour: useOnboardingStore(),
  shell: useUiStore()
})
