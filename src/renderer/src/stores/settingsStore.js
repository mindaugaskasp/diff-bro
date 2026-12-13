import { defineStore } from 'pinia'
import { loadPersisted, savePersisted } from '../persist'
import { activeLocale, setLocale as applyLocale } from '../i18n'
import { isValidAccelerator } from '../../../Shared/Kernel/isValidAccelerator'
import { noteRecent } from '../../../Modules/TextTools/renderer'
import { normalizeLocale } from '../../../Shared/I18n/normalizeLocale'
import {
  FILE_TYPE_LIMITS,
  NUMERIC_LIMITS,
  applyTheme,
  clampBackupHours,
  clampNumber,
  isDarkTheme,
  normalizeTheme,
  osTheme,
  resolveTheme,
  sanitizeSize,
  settingsStateFrom,
  themeForDay
} from '../../../Modules/Settings/renderer'
import { settingsOutside } from '../../../App/Renderer/settingsOutside'
import { backupActions } from './settingsBackup'
import { sidebarActions } from './settingsSidebar'

function readState() {
  let parsed
  try {
    parsed = JSON.parse(loadPersisted('settings') ?? '{}') || {}
  } catch {
    parsed = {}
  }
  // Theme is persisted under its own key, since long before the settings blob.
  return settingsStateFrom(parsed, settingsOutside(loadPersisted('theme')))
}

export const useSettingsStore = defineStore('settings', {
  state: () => readState(),
  getters: {
    maxSnippetSizeBytes: (s) => s.maxSnippetSizeKb * 1024,
    // The remembered size for a resizable dialog, or null for its default.
    dialogSize: (s) => (key) => s.dialogSizes[key] ?? null,
    // The configured MB limit for a file type (falls back to its default).
    fileSizeLimitMb: (s) => (type) =>
      s.fileSizeLimitsMb[type] ?? FILE_TYPE_LIMITS[type]?.default ?? 10,
    fileSizeLimitBytes() {
      return (type) => this.fileSizeLimitMb(type) * 1024 * 1024
    },
    // `locale` is null until the user chooses; this is what is actually rendering.
    activeLocale: (s) => s.locale ?? activeLocale(),
    // The picker's selected tile: while rotating, the day's theme is what shows.
    pickedTheme: (s) => (s.rotateThemeDaily ? s.theme : s.userTheme)
  },
  actions: {
    initTheme() {
      this.resolveActiveTheme()
      osTheme.onChange(() => this.resolveActiveTheme())
    },
    // Idempotent, so calling on focus rolls the daily theme over at midnight.
    resolveActiveTheme() {
      this.theme = this.rotateThemeDaily
        ? themeForDay()
        : resolveTheme(this.userTheme, osTheme.isDark())
      applyTheme(this.theme)
    },
    // Select any of the named themes (Settings picker). Unknown ids fall back
    // to the default rather than leaving the app unstyled.
    setTheme(id) {
      this.userTheme = normalizeTheme(id)
      savePersisted('theme', this.userTheme)
      // While rotating, the pick is saved for later but the active theme stays
      // the day's; otherwise it applies immediately.
      this.resolveActiveTheme()
    },
    // Applied to the renderer immediately and handed to main, whose menu is a
    // template built at startup and re-reads nothing on its own.
    setLocale(id) {
      this.locale = normalizeLocale(id)
      applyLocale(this.locale)
      this.persist()
      window.api?.setLocale?.(this.locale)
    },
    // Quick light/dark flip for the View menu + Ctrl+D: flips the ground, so a
    // dark-ground theme (Dark, Neon) goes Light and a light-ground one goes Dark.
    // From System it flips what is showing, and the flip replaces System.
    toggleTheme() {
      this.setTheme(isDarkTheme(resolveTheme(this.userTheme, osTheme.isDark())) ? 'light' : 'dark')
    },
    ...backupActions,
    ...sidebarActions,
    persist() {
      savePersisted(
        'settings',
        JSON.stringify({
          showRowTags: this.showRowTags,
          nestMultiTag: this.nestMultiTag,
          rotateThemeDaily: this.rotateThemeDaily,
          fileSizeLimitsMb: this.fileSizeLimitsMb,
          maxSnippetSizeKb: this.maxSnippetSizeKb,
          maxExportHeightPx: this.maxExportHeightPx,
          dialogSizes: this.dialogSizes,
          maximizeDialogs: this.maximizeDialogs,
          locale: this.locale,
          shutterSound: this.shutterSound,
          restoreSession: this.restoreSession,
          autoBackup: this.autoBackup,
          sidebarCollapsed: this.sidebarCollapsed,
          sidebarPanel: this.sidebarPanel,
          autoBackupHours: this.autoBackupHours,
          examplesSeeded: this.examplesSeeded,
          recentTools: this.recentTools,
          quickLookShortcut: this.quickLookShortcut,
          closeToTray: this.closeToTray,
          autoCloseOldest: this.autoCloseOldest
        })
      )
    },
    // Drives the palette's Recent section.
    noteToolUsed(id) {
      const next = noteRecent(this.recentTools, id)
      if (next.join() === this.recentTools.join()) return
      this.recentTools = next
      this.persist()
    },
    // Record that the one-time first-run example decision has been made.
    markExamplesSeeded() {
      if (this.examplesSeeded) return
      this.examplesSeeded = true
      this.persist()
    },
    setShowRowTags(value) {
      this.showRowTags = !!value
      this.persist()
    },
    setNestMultiTag(value) {
      this.nestMultiTag = !!value
      this.persist()
    },
    setRotateThemeDaily(value) {
      this.rotateThemeDaily = !!value
      this.persist()
    },
    setShutterSound(value) {
      this.shutterSound = !!value
      this.persist()
    },
    setAutoCloseOldest(value) {
      this.autoCloseOldest = value === true
      this.persist()
    },
    setAutoBackup(value) {
      this.autoBackup = value === true
      this.persist()
    },
    setAutoBackupHours(hours) {
      this.autoBackupHours = clampBackupHours(hours)
      this.persist()
    },
    setRestoreSession(value) {
      this.restoreSession = !!value
      this.persist()
    },
    setMaximizeDialogs(value) {
      this.maximizeDialogs = !!value
      this.persist()
    },
    setFileSizeLimitMb(type, value) {
      const spec = FILE_TYPE_LIMITS[type]
      if (!spec) return
      this.fileSizeLimitsMb = {
        ...this.fileSizeLimitsMb,
        [type]: clampNumber(value, spec.default, 1, spec.cap)
      }
      this.persist()
    },
    // Keyed by a stable dialog id, and clamped here too so a bogus stored size
    // can never reach persistence.
    setDialogSize(key, size) {
      const clamped = sanitizeSize(size)
      if (!clamped) return
      this.dialogSizes = { ...this.dialogSizes, [key]: clamped }
      this.persist()
    },
    // Three numbers with the same shape — value, default, floor, cap — so they
    // are one setter over a table rather than three that drift apart.
    setLimit(name, value) {
      const spec = NUMERIC_LIMITS[name]
      if (!spec) return
      this[name] = clampNumber(value, spec.default, spec.min, spec.max)
      this.persist()
    },
    // Read by main at the moment of a close (tray.js) — nothing to push live.
    setCloseToTray(on) {
      this.closeToTray = on === true
      this.persist()
    },
    // Rejects anything structurally invalid, so a bad value never reaches
    // settings.json; main still guards its own registration. Returns accepted.
    setQuickLookShortcut(accel) {
      if (!isValidAccelerator(accel)) return false
      this.quickLookShortcut = accel
      this.persist()
      return true
    }
  }
})
