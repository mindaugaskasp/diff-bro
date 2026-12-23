import type { SettingsState } from '../Domain/SettingsState/SettingsState'

// What of the state the settings file holds. The theme is not among it:
// that is kept under a key of its own.
export function storedSettings(state: SettingsState): Record<string, unknown> {
  return {
    showRowTags: state.showRowTags,
    nestMultiTag: state.nestMultiTag,
    rotateThemeDaily: state.rotateThemeDaily,
    fileSizeLimitsMb: state.fileSizeLimitsMb,
    maxSnippetSizeKb: state.maxSnippetSizeKb,
    maxExportHeightPx: state.maxExportHeightPx,
    dialogSizes: state.dialogSizes,
    maximizeDialogs: state.maximizeDialogs,
    locale: state.locale,
    shutterSound: state.shutterSound,
    restoreSession: state.restoreSession,
    autoBackup: state.autoBackup,
    sidebarCollapsed: state.sidebarCollapsed,
    sidebarPanel: state.sidebarPanel,
    autoBackupHours: state.autoBackupHours,
    examplesSeeded: state.examplesSeeded,
    recentTools: state.recentTools,
    quickLookShortcut: state.quickLookShortcut,
    quickLookCompact: state.quickLookCompact,
    closeToTray: state.closeToTray,
    autoCloseOldest: state.autoCloseOldest,
    tabPlacement: state.tabPlacement,
    tabColumnWidth: state.tabColumnWidth,
    documentLayout: state.documentLayout
  }
}
