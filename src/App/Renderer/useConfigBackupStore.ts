import {
  type ArchiveParts,
  type Restored,
  type Written,
  createConfigBackupStore
} from '../../Modules/Backup/renderer'
import { loadPersisted, savePersisted } from '../../renderer/src/persist.js'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'
import { useSnippetStore } from '../../renderer/src/stores/snippetStore.js'
import { useVaultStore } from '../../renderer/src/stores/vaultStore.js'
import { showNotice } from './showNotice'

const fieldOf = (answer: unknown, name: string): unknown =>
  typeof answer === 'object' && answer !== null ? Reflect.get(answer, name) : undefined

function writtenOf(answer: unknown): Written {
  const path = fieldOf(answer, 'path')
  const reason = fieldOf(answer, 'error')
  if (fieldOf(answer, 'ok') === true && typeof path === 'string') return { kind: 'written', path }
  if (fieldOf(answer, 'canceled') === true) return { kind: 'cancelled' }
  return { kind: 'failed', reason: typeof reason === 'string' ? reason : undefined }
}

function restoredOf(answer: unknown): Restored {
  const code = fieldOf(answer, 'error')
  if (fieldOf(answer, 'ok') === true) {
    return {
      kind: 'restored',
      parts: {
        snippets: fieldOf(answer, 'snippets'),
        vault: fieldOf(answer, 'vault'),
        settings: fieldOf(answer, 'settings'),
        session: fieldOf(answer, 'session')
      }
    }
  }
  return typeof code === 'string' ? { kind: 'refused', code } : { kind: 'cancelled' }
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
      writtenOf(await window.api.backupConfig(parts, passphrase)),
    backupTo: async (parts, passphrase, target) =>
      writtenOf(await window.api.backupConfigTo(parts, passphrase, target)),
    restore: async (passphrase) => restoredOf(await window.api.restoreConfig(passphrase))
  }
})
