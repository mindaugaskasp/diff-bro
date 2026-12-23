import { isValidAccelerator } from '../../../../Shared/Kernel/isValidAccelerator'
import { clampBackupHours } from '../Backup/clampBackupHours'
import { clampNumber } from '../Limit/clampNumber'
import { clampTabColumnWidth } from '../TabPlacement/clampTabColumnWidth'
import { dialogSizesOf } from '../DialogSize/dialogSizesOf'
import { fileLimitsOf } from '../Limit/fileLimitsOf'
import { normalizeTheme } from '../Theme/normalizeTheme'
import { NUMERIC_LIMITS } from '../Limit/numericLimits'
import { resolveTheme } from '../Theme/resolveTheme'
import { sanitizeSidebarPanel } from '../SidebarPanel/sanitizeSidebarPanel'
import { sanitizeDocumentLayout } from '../DocumentLayout/sanitizeDocumentLayout'
import { sanitizeTabPlacement } from '../TabPlacement/sanitizeTabPlacement'
import type { SettingsState } from './SettingsState'

// What is kept beside the settings file, and what the machine says.
export interface Outside {
  readonly theme?: unknown
  readonly isOsDark: boolean
  // The binding of the quick look-up where the file holds none.
  readonly defaultShortcut: string
  readonly maxRecentTools: number
  // Whether the app has a language.
  readonly isLocale: (id: unknown) => id is string
}

type Fields = Readonly<Record<string, unknown>>
type Switches = Pick<
  SettingsState,
  | 'showRowTags'
  | 'nestMultiTag'
  | 'rotateThemeDaily'
  | 'maximizeDialogs'
  | 'shutterSound'
  | 'autoCloseOldest'
  | 'restoreSession'
  | 'autoBackup'
  | 'sidebarCollapsed'
  | 'examplesSeeded'
  | 'closeToTray'
  | 'quickLookCompact'
>

// A switch is on by default where only a stated "off" turns it off, and
// off by default where only a stated "on" turns it on.
function switchesOf(parsed: Fields): Switches {
  return {
    showRowTags: parsed['showRowTags'] !== false,
    nestMultiTag: parsed['nestMultiTag'] !== false,
    rotateThemeDaily: parsed['rotateThemeDaily'] === true,
    maximizeDialogs: parsed['maximizeDialogs'] === true,
    shutterSound: parsed['shutterSound'] !== false,
    autoCloseOldest: parsed['autoCloseOldest'] === true,
    restoreSession: parsed['restoreSession'] !== false,
    autoBackup: parsed['autoBackup'] !== false,
    sidebarCollapsed: parsed['sidebarCollapsed'] === true,
    examplesSeeded: parsed['examplesSeeded'] === true,
    closeToTray: parsed['closeToTray'] !== false,
    quickLookCompact: parsed['quickLookCompact'] !== false
  }
}

const limitOf = (parsed: Fields, name: keyof typeof NUMERIC_LIMITS): number => {
  const { default: fallback, min, max } = NUMERIC_LIMITS[name]
  return clampNumber(parsed[name], fallback, min, max)
}

const localeOf = (stated: unknown, outside: Outside): string | null =>
  outside.isLocale(stated) ? stated : null

const recentToolsOf = (stored: unknown, most: number): string[] =>
  Array.isArray(stored)
    ? stored.filter((id): id is string => typeof id === 'string').slice(0, most)
    : []

// The state the settings open with, read of a file a person may have
// edited: each field is put back in range, and what is not there is its
// default.
export function settingsStateFrom(parsed: Fields, outside: Outside): SettingsState {
  const userTheme = normalizeTheme(outside.theme)
  const shortcut = parsed['quickLookShortcut']
  return {
    ...switchesOf(parsed),
    fileSizeLimitsMb: fileLimitsOf(parsed['fileSizeLimitsMb']),
    maxSnippetSizeKb: limitOf(parsed, 'maxSnippetSizeKb'),
    maxExportHeightPx: limitOf(parsed, 'maxExportHeightPx'),
    dialogSizes: dialogSizesOf(parsed['dialogSizes']),
    locale: localeOf(parsed['locale'], outside),
    sidebarPanel: sanitizeSidebarPanel(parsed['sidebarPanel']),
    tabPlacement: sanitizeTabPlacement(parsed['tabPlacement']),
    tabColumnWidth: clampTabColumnWidth(parsed['tabColumnWidth']),
    documentLayout: sanitizeDocumentLayout(parsed['documentLayout']),
    autoBackupHours: clampBackupHours(parsed['autoBackupHours']),
    recentTools: recentToolsOf(parsed['recentTools'], outside.maxRecentTools),
    quickLookShortcut: isValidAccelerator(shortcut) ? shortcut : outside.defaultShortcut,
    userTheme,
    theme: resolveTheme(userTheme, outside.isOsDark)
  }
}
