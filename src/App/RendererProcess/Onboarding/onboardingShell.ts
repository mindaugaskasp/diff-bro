import { useUiStore } from '../Window/useUiStore'

// The window store, by what the tours reach.
export interface OnboardingShell {
  ['showSettingsDialog']: boolean
  sidebarQuery: string
  sidebarTags: string[]
  ['prefillFillDates']: boolean
  settingsTab: string | null
  readonly hasOpenDialog: boolean
  // The last Fill in, by the snippet it filled.
  readonly lastSnippetFill: { readonly snippetId: string | null } | null
}

export function onboardingShell(): OnboardingShell {
  return useUiStore()
}
