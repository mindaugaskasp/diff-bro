import { movedRows } from '../../../../Shared/Ui/Row/movedRows'
import { derivedFrom } from '../../Domain/Language/derivedFrom'
import { formatTagFor } from '../../Domain/Tag/formatTagFor'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import { createEntry } from './createEntry'
import { editedFields } from './editedFields'
import { entryBinding } from './entryBinding'
import { isRebound } from './isRebound'
import type { SnippetSelf } from '../Library/SnippetStore'
import type { Box } from '../Library/Box'
import type { EntryActions } from '../Library/EntryActions'
import type { SnippetStorePorts } from '../Library/SnippetStorePorts'

type Writing = Pick<EntryActions, 'create' | 'update' | 'setSnippetSecret'>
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

type Identified = SnippetEntry & { readonly id: string }

const entryById = (entries: readonly SnippetEntry[], id: string | null): Identified | undefined =>
  entries.find((kept): kept is Identified => kept.id === id)

function bindingFor({ desk }: SnippetStorePorts, entry: Identified): string {
  return entryBinding(desk, entry)
}

// An entry is moved to the binding that holds its flag before the flag changes.
async function isBoundTo(
  ...[self, ports, entry, isSecretAsked]: [
    SnippetSelf,
    SnippetStorePorts,
    Identified,
    boolean | undefined
  ]
): Promise<boolean> {
  const isSecret = isSecretAsked ?? entry.secret
  if (entry.binding === 2 && entry.secret === isSecret) return true
  return isRebound(self, ports, entry, isSecret)
}

// What an opened entry's content tells: dropped when it did not open under a
// key that works, else what it says of itself kept, and an older entry moved
// to the binding that holds its flag.
async function keepOpened(
  ...[self, ports, entry, content]: [SnippetSelf, SnippetStorePorts, Identified, string | null]
): Promise<void> {
  if (content === null) {
    self.remove(entry.id)
    return
  }
  keepDerived(self, entry, derivedFrom(entry, content, ports.desk.detect))
  if (entry.binding !== 2 && (await isRebound(self, ports, entry, entry.secret))) self.persist()
}

function creating(ports: SnippetStorePorts): Pick<EntryActions, 'create'> & ThisType<SnippetSelf> {
  return {
    async create(draft): Promise<string | null> {
      const created = await createEntry(this, ports, draft)
      if (created.ok) return created.value
      this.keyError = created.error
      return null
    }
  }
}

function editing(ports: SnippetStorePorts): Pick<EntryActions, 'update'> & ThisType<SnippetSelf> {
  const { cipher, desk } = ports
  return {
    async update(id, change): Promise<void> {
      const entry = entryById(this.entries, id)
      if (!entry || !(await isBoundTo(this, ports, entry, change.isSecret))) return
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

function masking(
  ports: SnippetStorePorts
): Pick<EntryActions, 'setSnippetSecret'> & ThisType<SnippetSelf> {
  return {
    async setSnippetSecret(id, isSecret): Promise<void> {
      const entry = entryById(this.entries, id)
      if (entry?.secret === isSecret || !entry) return
      if (await isRebound(this, ports, entry, isSecret)) this.persist()
    }
  }
}

function opening(ports: SnippetStorePorts): Opening & ThisType<SnippetSelf> {
  const { cipher } = ports
  return {
    async load(id): Promise<string | null> {
      const entry = entryById(this.entries, id)
      if (!entry) return null
      const opened = await cipher.open(boxOf(entry), bindingFor(ports, entry))
      this.keyError = opened.ok ? null : opened.error
      if (!opened.ok) return null
      await keepOpened(this, ports, entry, opened.value)
      return opened.value
    },
    async loadVersion(id, index): Promise<string | null> {
      const entry = entryById(this.entries, id)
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
  return {
    ...creating(ports),
    ...editing(ports),
    ...masking(ports),
    ...opening(ports),
    ...placing()
  }
}
