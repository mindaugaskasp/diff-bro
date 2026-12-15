import type { useConfigBackupStore } from '../Backup/useConfigBackupStore'
import type { useConflictsStore } from '../Merge/useConflictsStore'
import type { useDiffStore } from '../Comparison/useDiffStore'
import type { useImageExportStore } from '../ImageExport/useImageExportStore'
import type { useLanStore } from '../LAN/useLanStore'
import type { useMergeStore } from '../Merge/useMergeStore'
import type { useOpenWithStore } from '../Comparison/useOpenWithStore'
import type { useSettingsStore } from '../Settings/useSettingsStore'
import type { useShareStore } from '../Sharing/useShareStore'
import type { useSnippetStore } from '../Snippets/useSnippetStore'
import type { useTabsStore } from '../Tabs/useTabsStore'
import type { useUiStore } from '../Window/useUiStore'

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
