import type { CommandStores } from './CommandStores'
import { runCliCommand } from '../Cli/runCliCommand'
import { runCommand } from './runCommand'
import { useConfigBackupStore } from '../Backup/useConfigBackupStore'
import { useConflictsStore } from '../Merge/useConflictsStore'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useImageExportStore } from '../ImageExport/useImageExportStore'
import { useLanStore } from '../LAN/useLanStore'
import { useMergeStore } from '../Merge/useMergeStore'
import { useOpenWithStore } from '../Comparison/useOpenWithStore'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useShareStore } from '../Sharing/useShareStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from '../Window/useUiStore'

// Read when a command runs, not when it is made, so the stores are the live ones.
const liveStores = (): CommandStores => ({
  diff: useDiffStore(),
  tabs: useTabsStore(),
  settings: useSettingsStore(),
  ui: useUiStore(),
  snippets: useSnippetStore(),
  configBackup: useConfigBackupStore(),
  imageExport: useImageExportStore(),
  share: useShareStore(),
  merge: useMergeStore(),
  conflicts: useConflictsStore(),
  openWith: useOpenWithStore(),
  lan: useLanStore()
})

export interface CommandRunner {
  readonly run: (action: string) => void
  readonly runFromMenu: (action: string) => void
  readonly runCli: (launch: unknown) => unknown
}

const run = (action: string): void => {
  runCommand(action, liveStores())
}

const runCli = (launch: unknown): unknown => runCliCommand(launch, liveStores())

// The one place that knows the registry and the stores both.
export function useCommands(): CommandRunner {
  return { run, runFromMenu: run, runCli }
}
