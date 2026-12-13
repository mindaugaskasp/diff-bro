import type { useConfigBackupStore } from './useConfigBackupStore'
import type { useConflictsStore } from './useConflictsStore'
import type { useDiffStore } from './useDiffStore'
import type { useImageExportStore } from './useImageExportStore'
import type { useLanStore } from './useLanStore'
import type { useMergeStore } from './useMergeStore'
import type { useOpenWithStore } from './useOpenWithStore'
import type { useSettingsStore } from './useSettingsStore'
import type { useShareStore } from './useShareStore'
import type { useSnippetStore } from './useSnippetStore'
import type { useTabsStore } from './useTabsStore'
import type { useUiStore } from './useUiStore'

// The stores a command is run with: handed over, never reached for, so the
// registry names no singleton and a test can hand it stand-ins.
export interface CommandStores {
  readonly diff: ReturnType<typeof useDiffStore>
  readonly tabs: ReturnType<typeof useTabsStore>
  readonly settings: ReturnType<typeof useSettingsStore>
  readonly ui: ReturnType<typeof useUiStore>
  readonly snippets: ReturnType<typeof useSnippetStore>
  readonly configBackup: ReturnType<typeof useConfigBackupStore>
  readonly imageExport: ReturnType<typeof useImageExportStore>
  readonly share: ReturnType<typeof useShareStore>
  readonly merge: ReturnType<typeof useMergeStore>
  readonly conflicts: ReturnType<typeof useConflictsStore>
  readonly openWith: ReturnType<typeof useOpenWithStore>
  readonly lan: ReturnType<typeof useLanStore>
}

// One row of the registry: what a menu, shortcut, palette entry or tool tile runs.
export type Command = (stores: CommandStores) => unknown
