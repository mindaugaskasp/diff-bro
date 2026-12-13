// Resolves the stores the registry's handlers ask for. The only place that
// knows both, which is what keeps utils/commands.js pure and the stores
// unaware of each other.

import { runCliCommand, runCommand } from '../utils/commands'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { useUiStore } from '../stores/uiStore'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { useConfigBackupStore } from '../../../App/Renderer/useConfigBackupStore'
import { useImageExportStore } from '../../../App/Renderer/useImageExportStore'
import { useShareStore } from '../../../App/Renderer/useShareStore'
import { useConflictsStore } from '../../../App/Renderer/useConflictsStore'
import { useMergeStore } from '../../../App/Renderer/useMergeStore'
import { useOpenWithStore } from '../../../App/Renderer/useOpenWithStore'
import { useLanStore } from '../../../App/Renderer/useLanStore'

const bundle = () => ({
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

export function useCommands() {
  const run = (action) => runCommand(action, bundle())
  return {
    run,
    runFromMenu: run,
    runCli: (command) => runCliCommand(command, bundle())
  }
}
