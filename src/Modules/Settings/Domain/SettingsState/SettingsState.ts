import type { DialogSize } from '../DialogSize/DialogSize'
import type { DocumentLayout } from '../DocumentLayout/DocumentLayout'
import type { TabPlacement } from '../TabPlacement/TabPlacement'
// The preferences, under the names the settings file keeps them by. They
// are plain text on disk: nothing here is a secret.
interface StoredSettings {
  // The tag word beside a name on every row of the sidebar.
  ['showRowTags']: boolean
  ['nestMultiTag']: boolean
  ['rotateThemeDaily']: boolean
  fileSizeLimitsMb: Record<string, number>
  maxSnippetSizeKb: number
  maxExportHeightPx: number
  dialogSizes: Record<string, DialogSize>
  ['maximizeDialogs']: boolean
  // Null until one is picked: the app follows the system till then.
  locale: string | null
  ['shutterSound']: boolean
  // Room is made on a full strip by closing the oldest tab.
  ['autoCloseOldest']: boolean
  ['restoreSession']: boolean
  ['autoBackup']: boolean
  ['sidebarCollapsed']: boolean
  sidebarPanel: string
  autoBackupHours: number
  ['examplesSeeded']: boolean
  // The tools last used, the latest first.
  recentTools: string[]
  quickLookShortcut: string
  ['quickLookCompact']: boolean
  ['closeToTray']: boolean
  tabPlacement: TabPlacement
  // In pixels, while the tabs are a column.
  tabColumnWidth: number
  documentLayout: DocumentLayout
}

export interface SettingsState extends StoredSettings {
  // The theme that was picked, kept under a key of its own.
  userTheme: string
  // The theme that shows: the one picked, or the day's while they rotate.
  theme: string
}
