import { movedRows } from '../../../../Shared/Ui/Row/movedRows'
import { derivedFrom } from '../../Domain/Language/derivedFrom'
import { formatTagFor } from '../../Domain/Tag/formatTagFor'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import { editedFields } from './editedFields'
import { newEntry } from './newEntry'
import type { Box } from '../Library/SnippetDesk'
import type { EntryActions, SnippetSelf, SnippetStorePorts } from '../Library/SnippetStore'

type Writing = Pick<EntryActions, 'create' | 'update'>
type Opening = Pick<EntryActions, 'load' | 'loadVersion'>
type Placing = Pick<EntryActions, 'remove' | 'toggleFavorite' | 'reorder'>

const GROUPS: Readonly<Record<string, 'favorites' | 'others'>> = {
  favorites: 'favorites',
  listed: 'others'
}

// An entry a file left without its box or what binds it opens as nothing.
const boxOf = (kept: { iv?: string; ['data']?: string }): Box => ({
  iv: kept.iv ?? '',
  ['data']: kept.data ?? ''
})

function bindingFor({ desk }: SnippetStorePorts, entry: SnippetEntry): string {
  return desk.bindingOf(entry.id ?? '', entry.aadSalt ?? '', entry.createdAt ?? 0)
}

function creating(ports: SnippetStorePorts): Pick<EntryActions, 'create'> & ThisType<SnippetSelf> {
  const { cipher, desk } = ports
  return {
    async create(draft): Promise<string | null> {
      const bound = { id: crypto.randomUUID(), aadSalt: crypto.randomUUID(), createdAt: Date.now() }
      const binding = desk.bindingOf(bound.id, bound.aadSalt, bound.createdAt)
      const sealed = await cipher.seal(draft.content, binding)
      if (!sealed.ok) {
        this.keyError = sealed.error
        return null
      }
      const format = formatTagFor(draft.language, draft.content, desk.detect)
      const tags = this.registerTags([...(draft.tags ?? []), format], draft.tagColors)
      const detected = desk.detect(draft.content)
      this.entries.push(newEntry(draft, { bound, box: sealed.value, detected, tags }))
      if (draft.shouldMark !== false) desk.markNewRow(bound.id)
      this.persist()
      return bound.id
    }
  }
}

function editing(ports: SnippetStorePorts): Pick<EntryActions, 'update'> & ThisType<SnippetSelf> {
  const { cipher, desk } = ports
  return {
    async update(id, change): Promise<void> {
      const entry = this.entries.find((kept) => kept.id === id)
      if (!entry) return
      const sealed = await cipher.seal(change.content, bindingFor(ports, entry))
      if (!sealed.ok) {
        this.keyError = sealed.error
        return
      }
      const format = formatTagFor(change.language ?? entry.language, change.content, desk.detect)
      const tags = change.tags && this.registerTags([...change.tags, format], change.tagColors)
      const edited = {
        box: sealed.value,
        detected: desk.detect(change.content),
        tags,
        now: Date.now()
      }
      Object.assign(entry, editedFields(entry, change, edited))
      this.persist()
    }
  }
}

function opening(ports: SnippetStorePorts): Opening & ThisType<SnippetSelf> {
  const { cipher, desk } = ports
  return {
    async load(id): Promise<string | null> {
      const entry = this.entries.find((kept) => kept.id === id)
      if (!entry) return null
      const opened = await cipher.open(boxOf(entry), bindingFor(ports, entry))
      this.keyError = opened.ok ? null : opened.error
      if (!opened.ok) return null
      // It does not open under a key that works: tampered or corrupted.
      if (opened.value === null) this.remove(entry.id ?? '')
      else keepDerived(this, entry, derivedFrom(entry, opened.value, desk.detect))
      return opened.value
    },
    async loadVersion(id, index): Promise<string | null> {
      const entry = this.entries.find((kept) => kept.id === id)
      const version = entry?.history[index]
      if (!entry || !version) return null
      const opened = await cipher.open(boxOf(version), bindingFor(ports, entry))
      if (!opened.ok) this.keyError = opened.error
      return opened.ok ? opened.value : null
    }
  }
}

// What the content says of itself, kept once it differs from what was kept.
function keepDerived(
  ...[self, entry, derived]: [SnippetSelf, SnippetEntry, ReturnType<typeof derivedFrom>]
): void {
  if (derived.detected === entry.detected && derived.vars === entry.vars) return
  Object.assign(entry, derived)
  self.persist()
}

function placing(): Placing & ThisType<SnippetSelf> {
  return {
    remove(id): void {
      this.entries = this.entries.filter((entry) => entry.id !== id)
      this.persist()
    },
    toggleFavorite(id): void {
      const entry = this.entries.find((kept) => kept.id === id)
      if (!entry) return
      entry.favorite = entry.favorite !== true
      this.persist()
    },
    // Favourites and the rest are separate lists, so a drag confined to its
    // own list cannot cross between them.
    reorder(group, fromIndex, toIndex): string | null {
      const reader = GROUPS[group]
      if (reader === undefined) return null
      const rows = this[reader]()
      const orders = new Map(
        movedRows(rows, fromIndex, toIndex).map(({ id, order }) => [id, order])
      )
      for (const entry of this.entries) {
        const order = orders.get(entry.id)
        if (order !== undefined) entry.order = order
      }
      this.persist()
      return rows[fromIndex]?.id ?? null
    }
  }
}

export function entryActions(
  ports: SnippetStorePorts
): Writing & Opening & Placing & ThisType<SnippetSelf> {
  return { ...creating(ports), ...editing(ports), ...opening(ports), ...placing() }
}
