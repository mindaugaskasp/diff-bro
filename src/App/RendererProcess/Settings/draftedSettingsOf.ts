import type { DraftedSettings } from './DraftSnapshot'

export const draftedSettingsOf = (state: DraftedSettings): DraftedSettings => ({
  userTheme: state.userTheme,
  rotateThemeDaily: state.rotateThemeDaily,
  locale: state.locale,
  maximizeDialogs: state.maximizeDialogs,
  showRowTags: state.showRowTags,
  nestMultiTag: state.nestMultiTag,
  shutterSound: state.shutterSound,
  fileSizeLimitsMb: state.fileSizeLimitsMb,
  maxExportHeightPx: state.maxExportHeightPx,
  maxSnippetSizeKb: state.maxSnippetSizeKb,
  closeToTray: state.closeToTray,
  autoCloseOldest: state.autoCloseOldest,
  restoreSession: state.restoreSession,
  autoBackup: state.autoBackup,
  autoBackupHours: state.autoBackupHours,
  quickLookShortcut: state.quickLookShortcut,
  quickLookCompact: state.quickLookCompact,
  tabPlacement: state.tabPlacement
})
