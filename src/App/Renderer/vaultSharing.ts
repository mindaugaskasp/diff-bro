import type { VaultSharing } from '../../Modules/Vault/renderer'
import {
  sealableFromDraft,
  sealableFromEntry,
  ttlSpan
} from '../../renderer/src/utils/shareEntry.js'

// Sharing is still legacy: the sealable shape and the keep ceiling are its
// pure helpers, and its file dialogs are three channels of its own.
export const vaultSharing: VaultSharing = {
  ttlSpan: (hours) => ttlSpan(hours),
  sealableFromEntry: (entry, payload) => sealableFromEntry(entry, payload),
  sealableFromDraft: ({ name, ttlHours, snapshot, tags }) =>
    sealableFromDraft({ name, ttlHours, snapshot, tags }),
  exportSealed: (sealable, fingerprints) => window.api.shareExport(sealable, fingerprints),
  importSealed: () => window.api.shareImport(),
  importSealedFrom: (path) => window.api.shareImportPath(path)
}
