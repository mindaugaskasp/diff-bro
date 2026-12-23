import type { StoreDefinition } from 'pinia'
import type { NUMERIC_LIMITS } from '../Domain/Limit/numericLimits'
import type { SettingsState } from '../Domain/SettingsState/SettingsState'
import type { DialogSize } from '../Domain/DialogSize/DialogSize'

interface SettingsReaders {
  maxSnippetSizeBytes: number
  // The size a dialog was left at, or null for its own.
  dialogSize: (name: string) => DialogSize | null
  fileSizeLimitMb: (type: string) => number
  fileSizeLimitBytes: (type: string) => number
  // The language that shows: the one picked, or the system's till then.
  activeLocale: string
  // The tile lit in the picker: the day's theme while they rotate.
  pickedTheme: string
}

export interface ThemeActions {
  initTheme: () => void
  // Safe to ask again: on focus, it rolls the day's theme over at midnight.
  resolveActiveTheme: () => void
  setTheme: (id: unknown) => void
  // Flips the ground of what shows, and that takes the place of System.
  toggleTheme: () => void
}

// A switch said loosely is on for anything truthy.
export interface LooseSwitches {
  setShowRowTags: (isOn: unknown) => void
  setNestMultiTag: (isOn: unknown) => void
  setRotateThemeDaily: (isOn: unknown) => void
  setShutterSound: (isOn: unknown) => void
  setRestoreSession: (isOn: unknown) => void
  setMaximizeDialogs: (isOn: unknown) => void
}

// A switch that guards work or the machine is on for a plain yes only.
export interface StrictSwitches {
  setAutoCloseOldest: (isOn: unknown) => void
  setAutoBackup: (isOn: unknown) => void
  setCloseToTray: (isOn: unknown) => void
  setQuickLookCompact: (isOn: unknown) => void
}

export interface SidebarActions {
  setSidebarCollapsed: (isCollapsed: unknown) => void
  setSidebarPanel: (id: unknown) => void
  setTabPlacement: (placement: unknown) => void
  setDocumentLayout: (layout: unknown) => void
  setTabColumnWidth: (width: unknown) => void
}

export interface LimitActions {
  setFileSizeLimitMb: (type: string, megabytes: unknown) => void
  setDialogSize: (name: string, size: unknown) => void
  setLimit: (name: string, stated: unknown) => void
  setAutoBackupHours: (hours: unknown) => void
}

export interface ShellActions {
  setLocale: (id: unknown) => void
  noteToolUsed: (id: string) => void
  markExamplesSeeded: () => void
  // One that may not be a shortcut is refused, and the binding stays.
  setQuickLookShortcut: (stated: unknown) => void
}

export interface KeepActions {
  persist: () => void
  // What a backup of the configuration carries.
  backupState: () => Record<string, unknown>
  restoreState: (state: unknown) => void
}

type SettingsActions = ThemeActions &
  LooseSwitches &
  StrictSwitches &
  SidebarActions &
  LimitActions &
  ShellActions &
  KeepActions

export type SettingsGetters = {
  [Reader in keyof SettingsReaders]: (state: SettingsState) => SettingsReaders[Reader]
}

export type LimitName = keyof typeof NUMERIC_LIMITS
export type SettingsSelf = SettingsState & SettingsReaders & SettingsActions
export type SettingsStoreDefinition = StoreDefinition<
  'settings',
  SettingsState,
  SettingsGetters,
  SettingsActions
>
export type SettingsStore = ReturnType<SettingsStoreDefinition>
