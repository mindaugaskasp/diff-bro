import type { CommandStores } from './CommandStores'
import { runCliCommand } from './runCliCommand'
import { runCommand } from './runCommand'
import { useConfigBackupStore } from './useConfigBackupStore'
import { useConflictsStore } from './useConflictsStore'
import { useDiffStore } from './useDiffStore'
import { useImageExportStore } from './useImageExportStore'
import { useLanStore } from './useLanStore'
import { useMergeStore } from './useMergeStore'
import { useOpenWithStore } from './useOpenWithStore'
import { useSettingsStore } from './useSettingsStore'
import { useShareStore } from './useShareStore'
import { useSnippetStore } from './useSnippetStore'
import { useTabsStore } from './useTabsStore'
import { useUiStore } from './useUiStore'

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
