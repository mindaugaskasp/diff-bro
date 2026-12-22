import { movedRows } from '../../../Shared/Ui/Row/movedRows'
import { DIFF_GROUPS } from '../Domain/diffGroups'
import type { EditActions, Group, Self } from './VaultStore'
import type { VaultStorePorts } from './VaultStorePorts'

type Placing = Pick<EditActions, 'reorder' | 'toggleFavorite' | 'remove'>
type Naming = Pick<EditActions, 'setTags' | 'rename'>
type Confirmations = Omit<EditActions, keyof Placing | keyof Naming>

const NAME_MAX = 120
const GROUPS: readonly string[] = DIFF_GROUPS
const isGroup = (name: string): name is Group => GROUPS.includes(name)

// Name, tags, star and order are plain beside the box and not bound to it,
// so none of these seals anything again.
function placing({ desk }: VaultStorePorts): Placing & ThisType<Self> {
  return {
    // One of the four groups; the other three are untouched.
    reorder(group, fromIndex, toIndex): string | null {
      if (!isGroup(group)) return null
      const rows = this[group]()
      const placed = new Map(
        movedRows(rows, fromIndex, toIndex).map(({ id, order }) => [id, order])
      )
      for (const entry of this.entries) entry.order = placed.get(entry.id) ?? entry.order
      this.persist()
      return rows[fromIndex]?.id ?? null
    },
    toggleFavorite(id): void {
      const entry = this.entries.find((diff) => diff.id === id)
      if (!entry) return
      entry.favorite = !entry.favorite
      this.persist()
    },
    remove(id): void {
      this.entries = this.entries.filter((diff) => diff.id !== id)
      desk.forgetEntry(id)
      this.persist()
    }
  }
}

function naming({ desk }: VaultStorePorts): Naming & ThisType<Self> {
  return {
    setTags(id, tags, colors): void {
      const entry = this.entries.find((diff) => diff.id === id)
      if (!entry) return
      entry.tags = colors ? desk.registerTags(tags, colors) : desk.registerTags(tags)
      this.persist()
    },
    rename(id, name): void {
      const entry = this.entries.find((diff) => diff.id === id)
      const clean = typeof name === 'string' ? name.trim().slice(0, NAME_MAX) : ''
      if (!entry || clean === '') return
      entry.name = clean
      this.persist()
    }
  }
}

function confirmations(): Confirmations & ThisType<Self> {
  return {
    requestRetag(id): void {
      const entry = this.entries.find((diff) => diff.id === id)
      if (entry) this.pendingRetag = { id, name: entry.name, tags: [...entry.tags] }
    },
    cancelRetag(): void {
      this.pendingRetag = null
    },
    requestDelete(id, name): void {
      this.pendingDelete = { id, name }
    },
    confirmDelete(): void {
      const pending = this.pendingDelete
      this.pendingDelete = null
      if (pending) this.remove(pending.id)
    },
    cancelDelete(): void {
      this.pendingDelete = null
    }
  }
}

export function editActions(ports: VaultStorePorts): EditActions & ThisType<Self> {
  return { ...placing(ports), ...naming(ports), ...confirmations() }
}
