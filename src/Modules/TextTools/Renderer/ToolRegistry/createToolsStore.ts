import { type StoreDefinition, defineStore } from 'pinia'
import type { Persistence } from '../../../../Shared/Ports/Persistence'
import { toolById } from '../../Domain/ToolRegistry/toolById'
import { type ToolRow, toolRows } from '../../Domain/ToolRegistry/toolRows'
import { TOOLS } from '../../Domain/ToolRegistry/tools'

interface ToolsState {
  pinned: string[]
}

// A type alias, not an interface: Pinia's getter tree wants an index signature.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- see above
type ToolsGetters = {
  isPinned: (state: ToolsState) => (id: string) => boolean
  // Pinned first, the rest in registry order. Using a tool never moves it.
  rows: (state: ToolsState) => ToolRow[]
  leadingRows: (state: ToolsState) => (limit: number) => ToolRow[]
  pinnedCount: (state: ToolsState) => number
  total: () => number
}

interface ToolsActions {
  togglePin: (id: string) => void
}

export type ToolsStoreDefinition = StoreDefinition<'tools', ToolsState, ToolsGetters, ToolsActions>
export type ToolsStore = ReturnType<ToolsStoreDefinition>

// Pins have their own persisted name; they are this module's state.
const NAME = 'tools'

// Kept pins outlive the registry (a hand-edited file, a tool since removed), so
// they are held to it on the way in and not on every render.
function keptPins(persistence: Persistence): string[] {
  const kept: unknown = persistence.restore(NAME)
  const pinned: unknown =
    typeof kept === 'object' && kept !== null ? Reflect.get(kept, 'pinned') : []
  const ids = Array.isArray(pinned)
    ? pinned.filter((id): id is string => typeof id === 'string')
    : []
  return [...new Set(ids)].filter((id) => toolById(id) !== undefined)
}

export function createToolsStore(persistence: Persistence): ToolsStoreDefinition {
  return defineStore<'tools', ToolsState, ToolsGetters, ToolsActions>('tools', {
    state: (): ToolsState => ({ pinned: keptPins(persistence) }),
    getters: {
      isPinned: (state) => (id: string) => state.pinned.includes(id),
      rows: (state) => toolRows(state.pinned),
      leadingRows: (state) => (limit: number) => toolRows(state.pinned, limit),
      pinnedCount: (state) => state.pinned.length,
      total: () => TOOLS.length
    },
    actions: {
      togglePin(id: string): void {
        if (!toolById(id)) return
        this.pinned = this.pinned.includes(id)
          ? this.pinned.filter((pinned) => pinned !== id)
          : [...this.pinned, id]
        persistence.persist(NAME, { pinned: this.pinned })
      }
    }
  })
}
