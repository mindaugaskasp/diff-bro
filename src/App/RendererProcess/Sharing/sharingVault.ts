import type { ArrivalOutcome, SealOutcome, SharingVault } from '../../../Modules/Sharing/renderer'
import { useVaultStore } from '../Vault/useVaultStore'

type Fields = Readonly<Record<string, unknown>>
type Draft = Parameters<ReturnType<typeof useVaultStore>['draftEntry']>[0]

const textOf = (given: unknown): string => (typeof given === 'string' ? given : '')

// The vault answers in fields: ok beside what was written, or an error.
function sealOutcome(answer: Fields): SealOutcome {
  if (answer['ok'] === true) {
    const hasLocalCopy = answer['localCopy'] !== false
    return { kind: 'written', to: textOf(answer['to']), path: textOf(answer['path']), hasLocalCopy }
  }
  const code = answer['error']
  return typeof code === 'string' ? { kind: 'refused', code } : { kind: 'closed' }
}

function arrivalOutcome(answer: Fields): ArrivalOutcome {
  if (answer['ok'] === true) {
    const id = answer['id']
    const name = textOf(Reflect.get(Object(answer['entry']), 'name'))
    return {
      kind: 'arrived',
      id: typeof id === 'string' ? id : null,
      name,
      from: textOf(answer['from'])
    }
  }
  const code = answer['error']
  return typeof code === 'string' ? { kind: 'refused', code } : { kind: 'closed' }
}

// A draft is the save dialog's own shape; the vault names what it reads.
const draftOf = (draft: Fields): Draft => {
  const { name, ttlHours, snapshot, tags } = draft
  return {
    name: textOf(name),
    ttlHours: typeof ttlHours === 'number' ? ttlHours : null,
    snapshot,
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : undefined
  }
}

// The saved diffs are the Vault module's: sharing reaches them here.
export const sharingVault: SharingVault = {
  draftEntry: (draft) => useVaultStore().draftEntry(draftOf(draft)),
  entryForShare: (id) => useVaultStore().entryForShare(id),
  share: async (id, fingerprints) =>
    sealOutcome(await useVaultStore().share(id ?? '', fingerprints)),
  shareDraft: async (draft, fingerprints) =>
    sealOutcome(await useVaultStore().shareDraft(draftOf(draft), fingerprints)),
  saveShareTwin: (draft, fingerprints) =>
    useVaultStore().saveShareTwin(draftOf(draft), fingerprints),
  recordShare: (id, fingerprints): void => {
    useVaultStore().recordShare(id, fingerprints)
  },
  importShared: async () => arrivalOutcome(await useVaultStore().importShared()),
  importSharedFrom: async (path) =>
    arrivalOutcome(await useVaultStore().importSharedFromPath(path)),
  load: (id) => useVaultStore().load(id)
}
