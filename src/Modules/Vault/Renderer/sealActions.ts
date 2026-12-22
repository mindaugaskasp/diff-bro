import { NEW_ROW_ORDER } from '../../../Shared/Ui/Row/newRowOrder'
import type { Box } from '../Domain/Box'
import { diffBinding } from '../Domain/diffBinding'
import { diffFormatTag } from '../Domain/diffFormatTag'
import { isLive } from '../Domain/isLive'
import type { SavedDiff } from '../Domain/SavedDiff'
import { openedText } from './openedText'
import { sealedBox } from './sealedBox'
import { untitledDiff } from './untitledDiff'
import type { SealActions, Self } from './VaultStore'
import type { Arrival } from './Arrival'
import type { Fields } from './Fields'
import type { VaultStorePorts } from './VaultStorePorts'

type Makers = Pick<SealActions, 'save' | 'receive' | 'keep' | 'noteKeyFailure'>
type Openers = Pick<SealActions, 'update' | 'load'>

const isRecord = (parsed: unknown): parsed is Fields =>
  typeof parsed === 'object' && parsed !== null

// Undefined for text that is not a diff's content.
function payloadOf(plaintext: string | null): Fields | null | undefined {
  if (plaintext === null) return undefined
  try {
    const parsed: unknown = JSON.parse(plaintext)
    return isRecord(parsed) ? parsed : null
  } catch {
    return undefined
  }
}

function newDiff(id: string, arrival: Arrival, box: Box): Omit<SavedDiff, 'tags'> {
  const { name, payload, createdAt, expiresAt, from } = arrival
  const plain = { id, name: name === '' ? untitledDiff() : name, createdAt, expiresAt, from }
  const shown = { order: NEW_ROW_ORDER, format: diffFormatTag(payload), ['favorite']: false }
  return { ...plain, ...shown, sharedTo: [], ...box }
}

function makers({ client, desk, sharing }: VaultStorePorts): Makers & ThisType<Self> {
  return {
    // Null hours keeps the diff; any number is capped at the keep ceiling.
    async save(...[name, ttlHours, payload, tags = []]): Promise<string | null> {
      const expiresAt = ttlHours === null ? null : Date.now() + sharing.ttlSpan(ttlHours)
      return this.keep({ name, payload, createdAt: Date.now(), expiresAt, from: null, tags })
    },
    // The sender's own times are kept, so it expires at the same moment everywhere.
    async receive(arrival): Promise<string | null> {
      return this.keep({ ...arrival, tags: ['imported', ...(arrival.tags ?? [])] })
    },
    async keep(arrival): Promise<string | null> {
      const id = crypto.randomUUID()
      const { payload, createdAt, expiresAt, from } = arrival
      const box = await sealedBox(client, payload, diffBinding(id, createdAt, expiresAt, from))
      // No half-made entry that could never be opened.
      if (!box.ok) return this.noteKeyFailure(box.error)
      const tags = desk.registerTags(arrival.tags)
      this.entries.push({ ...newDiff(id, arrival, box.value), tags })
      if (arrival.isMarked !== false) desk.markNewRow(id)
      this.persist()
      return id
    },
    noteKeyFailure(failure): null {
      this.keyError = failure
      return null
    }
  }
}

function openers({ client, desk, sharing }: VaultStorePorts): Openers & ThisType<Self> {
  return {
    // Same diff, newer content: the id, the making and the star survive. The
    // box is bound to the new expiry, so the old one cannot be replayed under it.
    async update(id, { name, ttlHours, payload, tags = [] }): Promise<string | null> {
      // A diff someone else signed is theirs; the caller makes a new one.
      const entry = this.entries.find((diff) => diff.id === id && !diff.from)
      if (!entry) return null
      const expiresAt = ttlHours === null ? null : Date.now() + sharing.ttlSpan(ttlHours)
      const bound = diffBinding(entry.id, entry.createdAt, expiresAt, entry.from)
      const box = await sealedBox(client, payload, bound)
      if (!box.ok) return this.noteKeyFailure(box.error)
      const shown = { name: name || entry.name, format: diffFormatTag(payload) }
      Object.assign(entry, { expiresAt, ...shown, tags: desk.registerTags(tags), ...box.value })
      this.persist()
      return entry.id
    },
    async load(id): Promise<Fields | null> {
      const entry = this.entries.find((diff) => diff.id === id && isLive(diff, Date.now()))
      if (!entry) return null
      const opened = await openedText(client, entry)
      if (!opened.ok) return this.noteKeyFailure(opened.error)
      const payload = payloadOf(opened.value)
      // Under a good key this entry alone is tampered or corrupt: it goes.
      if (payload === undefined) this.remove(id)
      else this.keyError = null
      return payload ?? null
    }
  }
}

export function sealActions(ports: VaultStorePorts): SealActions & ThisType<Self> {
  return { ...makers(ports), ...openers(ports) }
}
