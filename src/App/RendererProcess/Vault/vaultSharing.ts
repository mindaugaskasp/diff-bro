import {
  type SharingClient,
  keepSpan,
  sealableFromDraft,
  sealableFromEntry
} from '../../../Modules/Sharing/renderer'
import type { VaultSharing } from '../../../Modules/Vault/renderer'

type Fields = Readonly<Record<string, unknown>>
type Opened = Awaited<ReturnType<SharingClient['importDiff']>>

const CLOSED: Fields = { canceled: true }

// The vault reads a refusal as an error code beside whoever it names, and a
// closed dialog under its own name.
function openedFields(answer: Opened): Fields {
  if (answer.ok) return { ok: true, ...answer.value }
  const refusal = typeof answer.error === 'string' ? { code: answer.error } : answer.error
  const { code, ...who } = refusal
  return code === 'cancelled' ? CLOSED : { error: code, ...who }
}

// The sealable shape and the keep ceiling are Sharing's, and so are the file
// dialogs a sealed diff leaves and arrives through.
export const vaultSharing: VaultSharing = {
  ttlSpan: (hours) => keepSpan(hours),
  sealableFromEntry: (entry, payload) => ({ ...sealableFromEntry(entry, payload) }),
  sealableFromDraft: (draft) => ({ ...sealableFromDraft(draft) }),
  exportSealed: async (entry, fingerprints) => {
    const answer = await window.api.exportDiff({ entry, fingerprints })
    if (answer.ok) return { ok: true, ...answer.value }
    return answer.error === 'cancelled' ? CLOSED : { error: answer.error }
  },
  importSealed: async () => openedFields(await window.api.importDiff({})),
  importSealedFrom: async (path) => openedFields(await window.api.importDiffAt({ path }))
}
