// The one file that knows where the rules of the settings live: the
// themes, what a settings file is read as, the editor's fonts, the pages
// of the dialog, and what a keyboard shortcut may be. The suites beside
// it are frozen through the conversion; only these bindings move.
import * as own from '../../../src/Modules/Settings/renderer'
import { acceleratorFromEvent as ownFromEvent } from '../../../src/Shared/Kernel/acceleratorFromEvent'
import { acceleratorKeys as ownKeys } from '../../../src/Shared/Kernel/acceleratorKeys'
import { acceleratorLabel as ownLabel } from '../../../src/Shared/Kernel/acceleratorLabel'
import { isLocale } from '../../../src/Shared/I18n/isLocale'
import { defaultQuickLookShortcut } from '../../../src/Shared/Kernel/defaultQuickLookShortcut'
import { isValidAccelerator as ownIsValid } from '../../../src/Shared/Kernel/isValidAccelerator'

const themes = own
const defaults = own
const fonts = own
const nav = own
const accelerators = {
  acceleratorFromEvent: ownFromEvent,
  acceleratorKeys: ownKeys,
  acceleratorLabel: ownLabel,
  isValidAccelerator: ownIsValid
}

type Loose = (...given: readonly unknown[]) => unknown

// The rule, called with what a frozen case hands in: files edited by
// hand, ids that are none, and sizes that are no numbers.
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

// ── themes ───────────────────────────────────────────────────────────────────

export interface Theme {
  readonly id: string
  readonly label: string
  readonly ['dark']: boolean
  readonly swatch: Readonly<Record<'bg' | 'accent' | 'add' | 'del', string>>
}

export const THEMES = themes.THEMES as readonly Theme[]
export const SYSTEM_THEME: string = themes.SYSTEM_THEME
export const DEFAULT_THEME: string = themes.SYSTEM_THEME
export const SYSTEM_TILE = themes.SYSTEM_TILE

export const isValidTheme = (id: unknown): boolean => run(themes.isValidTheme, id)
export const normalizeTheme = (id: unknown): string => run(themes.normalizeTheme, id)
export const resolveTheme = (id: string, isOsDark: boolean): string =>
  run(themes.resolveTheme, id, isOsDark)
export const isDarkTheme = (id: unknown): boolean => run(themes.isDarkTheme, id)
export const themeForDay = (day?: Date): string =>
  day ? run(themes.themeForDay, day) : run(themes.themeForDay)
// Stamps the theme onto the document.
export const applyTheme = (theme: string): void => {
  themes.applyTheme(theme)
}

// ── what a settings file is read as ──────────────────────────────────────────

export type Settings = Readonly<Record<string, unknown>>

// The binding of the quick look-up where none was chosen, off Windows.
export const DEFAULT_QUICKLOOK_SHORTCUT: string = defaultQuickLookShortcut('linux')
export const BACKUP_HOURS = defaults.BACKUP_HOURS as readonly number[]
export const SIDEBAR_PANELS = defaults.SIDEBAR_PANELS as readonly string[]
export const FILE_TYPE_LIMITS = defaults.FILE_TYPE_LIMITS as Readonly<
  Record<string, { readonly default: number; readonly cap: number }>
>
export const NUMERIC_LIMITS = defaults.NUMERIC_LIMITS as Readonly<
  Record<string, { readonly default: number; readonly min: number; readonly max: number }>
>
export const DEFAULT_SNIPPET_DIALOG_SIZE = defaults.DEFAULT_SNIPPET_DIALOG_SIZE as {
  readonly width: number
  readonly height: number
}

// The state the settings open with: what the file holds, each field put
// back in range, with the theme kept beside it and what the system asks.
export const settingsState = (
  parsed: object,
  outside: { theme?: unknown; isOsDark?: boolean } = {}
): Settings =>
  run(defaults.settingsStateFrom, parsed, {
    theme: outside.theme,
    isOsDark: outside.isOsDark === true,
    defaultShortcut: DEFAULT_QUICKLOOK_SHORTCUT,
    maxRecentTools: 9,
    isLocale
  })

export const clampBackupHours = (hours: unknown): number => run(defaults.clampBackupHours, hours)
export const sanitizeSidebarPanel = (id: unknown): string => run(defaults.sanitizeSidebarPanel, id)
export const clampNumber = (
  ...given: [stated: unknown, fallback: number | null, min: number, max: number]
): number | null => run(defaults.clampNumber, ...given)
export const sanitizeSize = (size: unknown): { width: number; height: number } | null =>
  run(defaults.sanitizeSize, size)
export const defaultFileLimits = (): Record<string, number> =>
  Object.fromEntries(
    Object.entries(defaults.FILE_TYPE_LIMITS).map(([type, limit]) => [type, limit.default])
  )

// ── the editor's fonts ───────────────────────────────────────────────────────

type Measure = (css: string) => number

export const EDITOR_FONTS = fonts.EDITOR_FONTS as readonly string[]
export const isFontInstalled = (family: string, measure: Measure): boolean =>
  run(fonts.isFontInstalled, family, measure)
export const installedFonts = (measure: Measure): string[] => run(fonts.installedFonts, measure)
export const isEditorFont = (family: unknown): boolean => run(fonts.isEditorFont, family)
export const fontStack = (family: string): string => run(fonts.fontStack, family)

// ── the pages of the dialog ──────────────────────────────────────────────────

export interface SettingsGroup {
  readonly id: string
  readonly labelKey: string
  readonly pages: readonly { readonly id: string; readonly labelKey: string }[]
}

export interface NavState {
  readonly page: string
  readonly open: string | null
}

export const settingsGroups = (isWindows: boolean): SettingsGroup[] =>
  run(nav.settingsGroups, isWindows)
export const groupOfPage = (groups: readonly SettingsGroup[], pageId: unknown): string | null =>
  run(nav.groupOfPage, groups, pageId)
export const navForPage = (groups: readonly SettingsGroup[], pageId: unknown): NavState =>
  run(nav.navForPage, groups, pageId)
export const navAfterGroupClick = (
  ...given: [groups: readonly SettingsGroup[], state: NavState, groupId: string]
): NavState => run(nav.navAfterGroupClick, ...given)

// ── a keyboard shortcut ──────────────────────────────────────────────────────

export interface KeyDown {
  readonly code: string
  readonly ['ctrlKey']?: boolean
  readonly ['metaKey']?: boolean
  readonly ['altKey']?: boolean
  readonly ['shiftKey']?: boolean
}

export const acceleratorFromEvent = (pressed: KeyDown): string | null =>
  run(accelerators.acceleratorFromEvent, pressed)
export const isValidAccelerator = (stated: unknown): boolean =>
  run(accelerators.isValidAccelerator, stated)
export const acceleratorLabel = (stated: unknown, isMac: boolean): string =>
  run(accelerators.acceleratorLabel, stated, isMac)
export const acceleratorKeys = (stated: unknown, isMac: boolean): string[] =>
  run(accelerators.acceleratorKeys, stated, isMac)
