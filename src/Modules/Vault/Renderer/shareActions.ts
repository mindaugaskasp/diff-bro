import { arrivalOf } from './arrivalOf'
import type { Self, ShareActions } from './VaultStore'
import type { Fields } from './Fields'
import type { VaultStorePorts } from './VaultStorePorts'

type Outgoing = Pick<
  ShareActions,
  'entryForShare' | 'draftEntry' | 'share' | 'shareDraft' | 'saveShareTwin'
>
type Incoming = Pick<ShareActions, 'importShared' | 'importSharedFromPath' | 'recordShare'>

// A share is all or nothing: only a written file is one. Closing the picker
// or the save dialog leaves no record and no local copy behind.
function outgoing({ sharing }: VaultStorePorts): Outgoing & ThisType<Self> {
  return {
    async entryForShare(id): Promise<Fields | null> {
      const entry = this.entries.find((diff) => diff.id === id)
      const payload = entry ? await this.load(id) : null
      return entry && payload ? sharing.sealableFromEntry(entry, payload) : null
    },
    draftEntry: (draft) => sharing.sealableFromDraft(draft),
    async share(id, fingerprints): Promise<Fields> {
      const sealable = await this.entryForShare(id)
      if (!sealable) return { error: 'missing' }
      const answer = await sharing.exportSealed(sealable, fingerprints)
      if (answer['ok'] === true) this.recordShare(id, fingerprints)
      return answer
    },
    // Sealed from the diff as it is on screen; the local twin is saved only
    // once the file is written, and one that could not be is said.
    async shareDraft(draft, fingerprints): Promise<Fields> {
      const answer = await sharing.exportSealed(this.draftEntry(draft), fingerprints)
      if (answer['ok'] !== true) return answer
      return { ...answer, localCopy: (await this.saveShareTwin(draft, fingerprints)) !== null }
    },
    async saveShareTwin({ name, ttlHours, snapshot, tags }, fingerprints): Promise<string | null> {
      const id = await this.save(name, ttlHours, snapshot, tags ?? [])
      if (id !== null) this.recordShare(id, fingerprints)
      return id
    }
  }
}

async function ingestedAnswer(store: Self, answer: Fields): Promise<Fields> {
  if (answer['ok'] !== true) return answer
  return { ...answer, id: await store.receive(arrivalOf(answer)) }
}

function textsIn(given: unknown): string[] {
  const texts: unknown[] = Array.isArray(given) ? given : []
  return texts.filter((text) => typeof text === 'string').filter((text) => text !== '')
}

function incoming({ sharing }: VaultStorePorts): Incoming & ThisType<Self> {
  return {
    async importShared(): Promise<Fields> {
      return ingestedAnswer(this, await sharing.importSealed())
    },
    async importSharedFromPath(path): Promise<Fields> {
      return ingestedAnswer(this, await sharing.importSealedFrom(path))
    },
    // Sealing for the same key again updates when, rather than stacking.
    recordShare(id, fingerprints): void {
      const entry = this.entries.find((diff) => diff.id === id)
      if (!entry) return
      const records = new Map(entry.sharedTo.map((record) => [record.fp, record]))
      for (const fingerprint of textsIn(fingerprints)) {
        records.set(fingerprint, { fp: fingerprint, at: Date.now() })
      }
      entry.sharedTo = Array.from(records.values())
      this.persist()
    }
  }
}

export function shareActions(ports: VaultStorePorts): ShareActions & ThisType<Self> {
  return { ...outgoing(ports), ...incoming(ports) }
}
