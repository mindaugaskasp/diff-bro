import { createPinia } from 'pinia'
import {
  type ToolsStore,
  createToolsStore
} from '../../../../../src/Modules/TextTools/Renderer/ToolRegistry/createToolsStore'
import type { Persistence } from '../../../../../src/Shared/Ports/Persistence'

export interface ToolsWorld {
  readonly store: ToolsStore
  readonly kept: Map<string, unknown>
  readonly ran: string[]
  readonly runCommand: (action: string) => void
}

// The tools store over an in-memory persistence that starts with what is given.
export function openToolsWorld(restored: unknown = null): ToolsWorld {
  const kept = new Map<string, unknown>([['tools', restored]])
  const persistence: Persistence = {
    restore: (name) => kept.get(name) ?? null,
    persist: (name, state): void => {
      kept.set(name, state)
    }
  }
  const ran: string[] = []
  return {
    store: createToolsStore(persistence)(createPinia()),
    kept,
    ran,
    runCommand: (action): void => {
      ran.push(action)
    }
  }
}
