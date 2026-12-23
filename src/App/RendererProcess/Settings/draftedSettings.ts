// Only what the dialog edits: the settings file also carries state the app
// changes on its own (examples seeded, recent tools), which a discard keeps.
export const DRAFTED_SETTINGS = [
  'userTheme',
  'rotateThemeDaily',
  'locale',
  'maximizeDialogs',
  'showRowTags',
  'nestMultiTag',
  'shutterSound',
  'fileSizeLimitsMb',
  'maxExportHeightPx',
  'maxSnippetSizeKb',
  'closeToTray',
  'autoCloseOldest',
  'restoreSession',
  'autoBackup',
  'autoBackupHours',
  'quickLookShortcut',
  'quickLookCompact',
  'tabPlacement'
] as const
