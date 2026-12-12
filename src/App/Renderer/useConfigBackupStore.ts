import {
  type ArchiveParts,
  type Restored,
  type Written,
  createConfigBackupStore
} from '../../Modules/Backup/renderer'
import type { ArchiveClient } from '../../Modules/Sharing/renderer'
import { loadPersisted, savePersisted } from '../../renderer/src/persist.js'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'
import { useSnippetStore } from '../../renderer/src/stores/snippetStore.js'
import { showNotice } from './showNotice'
import { useVaultStore } from './useVaultStore'

type WrittenAnswer = Awaited<ReturnType<ArchiveClient['backupConfig']>>
type RestoredAnswer = Awaited<ReturnType<ArchiveClient['restoreConfig']>>

function writtenOf(answer: WrittenAnswer): Written {
  if (answer.ok) return { kind: 'written', path: answer.value.path }
  return answer.error === 'cancelled'
    ? { kind: 'cancelled' }
    : { kind: 'failed', reason: answer.error }
}

function restoredOf(answer: RestoredAnswer): Restored {
  if (answer.ok) return { kind: 'restored', parts: answer.value }
  return answer.error === 'cancelled'
    ? { kind: 'cancelled' }
    : { kind: 'refused', code: answer.error }
}

// The whole settings blob, not the theme alone, and the open comparisons.
async function collect(): Promise<ArchiveParts> {
  return {
    snippets: await useSnippetStore().fullBundle(),
    vault: await useVaultStore().fullBundle(),
    settings: useSettingsStore().backupState(),
    session: loadPersisted('session')
  }
}

// The session is kept for the next launch, not applied live: replacing the
// comparisons on screen mid-restore is not what "restore my backup" asked for.
async function apply(parts: ArchiveParts): Promise<void> {
  if (parts.snippets) await useSnippetStore().restoreBundle(parts.snippets)
  if (parts.vault) await useVaultStore().restoreBundle(parts.vault)
  if (typeof parts.session === 'string') savePersisted('session', parts.session)
  if (parts.settings) useSettingsStore().restoreState(parts.settings)
}

export const useConfigBackupStore = createConfigBackupStore({
  showNotice,
  collect,
  apply,
  archive: {
    backup: async (parts, passphrase) =>
      writtenOf(await window.api.backupConfig({ bundle: parts, passphrase })),
    backupTo: async (parts, passphrase, target) =>
      writtenOf(await window.api.backupConfigTo({ bundle: parts, passphrase, target })),
    restore: async (passphrase) => restoredOf(await window.api.restoreConfig({ passphrase }))
  }
})
