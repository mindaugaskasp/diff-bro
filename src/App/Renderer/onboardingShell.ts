import { useUiStore } from '../../renderer/src/stores/uiStore.js'

// The legacy window store, by what the tours reach. Its own types are
// inferred from JavaScript, so it is named here as it is called.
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
