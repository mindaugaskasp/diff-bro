// The one file that knows where the settings are kept: the store that
// holds them, puts each back in range as it is set, writes them to the
// settings file, and stamps the theme. The suite beside it is frozen
// through the conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { useEditorFontStore } from '../../../src/App/RendererProcess/Settings/useEditorFontStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'

interface Size {
  width: number
  height: number
}

interface SettingsStore {
  // ── what it holds, under the names the file keeps ──
  ['showRowTags']: boolean
  ['nestMultiTag']: boolean
  ['rotateThemeDaily']: boolean
  fileSizeLimitsMb: Record<string, number>
  maxSnippetSizeKb: number
  maxExportHeightPx: number
  dialogSizes: Record<string, Size>
  ['maximizeDialogs']: boolean
  locale: string | null
  ['shutterSound']: boolean
  ['autoCloseOldest']: boolean
  ['restoreSession']: boolean
  ['autoBackup']: boolean
  ['sidebarCollapsed']: boolean
  sidebarPanel: string
  autoBackupHours: number
  ['examplesSeeded']: boolean
  recentTools: string[]
  quickLookShortcut: string
  ['quickLookCompact']: boolean
  ['closeToTray']: boolean
  userTheme: string
  theme: string
  // ── what it works out ──
  maxSnippetSizeBytes: number
  dialogSize: (name: string) => Size | null
  fileSizeLimitMb: (type: string) => number
  fileSizeLimitBytes: (type: string) => number
  activeLocale: string
  pickedTheme: string
  // ── what is asked of it ──
  initTheme: () => void
  resolveActiveTheme: () => void
  setTheme: (id: unknown) => void
  toggleTheme: () => void
  setLocale: (id: unknown) => void
  noteToolUsed: (id: string) => void
  markExamplesSeeded: () => void
  setShowRowTags: (isOn: unknown) => void
  setNestMultiTag: (isOn: unknown) => void
  setRotateThemeDaily: (isOn: unknown) => void
  setShutterSound: (isOn: unknown) => void
  setAutoCloseOldest: (isOn: unknown) => void
  setAutoBackup: (isOn: unknown) => void
  setAutoBackupHours: (hours: unknown) => void
  setRestoreSession: (isOn: unknown) => void
  setMaximizeDialogs: (isOn: unknown) => void
  setCloseToTray: (isOn: unknown) => void
  setQuickLookCompact: (isOn: unknown) => void
  setFileSizeLimitMb: (type: string, megabytes: unknown) => void
  setDialogSize: (name: string, size: unknown) => void
  setLimit: (name: string, stated: unknown) => void
  setQuickLookShortcut: (stated: unknown) => boolean
  setSidebarCollapsed: (isCollapsed: unknown) => void
  setSidebarPanel: (id: unknown) => void
  backupState: () => Record<string, unknown>
  restoreState: (state: unknown) => void
}

interface FontStore {
  family: string
  setFamily: (family: unknown) => void
}

const SETTINGS_FILE = 'diffbro.settings'
const THEME_FILE = 'diffbro.theme'
const FONT_FILE = 'diffbro.editorFont'

// The system's ground, and the listeners waiting on it changing.
const system: { isDark: boolean; listeners: (() => void)[] } = { isDark: false, listeners: [] }

export interface SettingsDesk {
  // The store of a window opened now, over what is stored.
  open: () => SettingsStore
  openFonts: () => FontStore
  storedSettings: () => Record<string, unknown>
  storedText: () => string | null
  putStoredSettings: (settings: object) => void
  storedTheme: () => string | null
  putStoredTheme: (theme: string) => void
  storedFont: () => Record<string, unknown>
  putStoredFont: (font: object) => void
  // The system asks for a dark ground or a light one, and says so.
  setOsDark: (isDark: boolean) => void
  // The languages main was told of, in order.
  toldMain: string[]
  stampedTheme: () => string | undefined
}

const fileOf = (name: string): Record<string, unknown> =>
  JSON.parse(localStorage.getItem(name) ?? '{}') as Record<string, unknown>

// A fresh install on a system that asks for a light ground.
export function settingsDesk(): SettingsDesk {
  localStorage.clear()
  Object.assign(system, { isDark: false, listeners: [] })
  const toldMain: string[] = []
  Reflect.set(window, 'api', { setLocale: (id: string): void => void toldMain.push(id) })
  // Asked afresh each time, so what it says is the ground of that moment.
  Reflect.set(window, 'matchMedia', () => ({
    ['matches']: system.isDark,
    addEventListener: (_kind: string, listener: () => void): void =>
      void system.listeners.push(listener)
  }))
  Reflect.deleteProperty(document.documentElement.dataset, 'theme')
  return {
    open: (): SettingsStore => {
      setActivePinia(createPinia())
      const store = useSettingsStore()
      // Whether a shortcut was taken is read of the binding it left.
      const hasTakenShortcut = (stated: unknown): boolean => {
        store.setQuickLookShortcut(stated)
        return store.quickLookShortcut === stated
      }
      return new Proxy(store, {
        get: (held, name) =>
          name === 'setQuickLookShortcut' ? hasTakenShortcut : (Reflect.get(held, name) as unknown)
      }) as unknown as SettingsStore
    },
    openFonts: (): FontStore => {
      setActivePinia(createPinia())
      return useEditorFontStore()
    },
    storedSettings: () => fileOf(SETTINGS_FILE),
    storedText: () => localStorage.getItem(SETTINGS_FILE),
    putStoredSettings: (settings): void => {
      localStorage.setItem(SETTINGS_FILE, JSON.stringify(settings))
    },
    storedTheme: () => localStorage.getItem(THEME_FILE),
    putStoredTheme: (theme): void => {
      localStorage.setItem(THEME_FILE, theme)
    },
    storedFont: () => fileOf(FONT_FILE),
    putStoredFont: (font): void => {
      localStorage.setItem(FONT_FILE, JSON.stringify(font))
    },
    setOsDark: (isDark): void => {
      system.isDark = isDark
      for (const listener of system.listeners) listener()
    },
    toldMain,
    stampedTheme: () => document.documentElement.dataset['theme']
  }
}
