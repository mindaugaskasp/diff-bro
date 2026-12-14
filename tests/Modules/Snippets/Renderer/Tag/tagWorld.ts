import { type Pinia, createPinia } from 'pinia'
import { createSnippetStore } from '../../../../../src/Modules/Snippets/Renderer/Library/createSnippetStore'
import type {
  SnippetStore,
  SnippetStorePorts
} from '../../../../../src/Modules/Snippets/Renderer/Library/SnippetStore'

export interface TagWorld {
  readonly store: SnippetStore
  readonly pinia: Pinia
  // How many times the library was written back.
  readonly savesCount: () => number
}

interface Kept {
  readonly tags?: Readonly<Record<string, { color: string; rank: number }>>
  readonly entries?: readonly Readonly<Record<string, unknown>>[]
}

const refuseCall = (): never => {
  throw new Error('not part of this test')
}

function portsOver(kept: Kept, writes: unknown[]): SnippetStorePorts {
  return {
    client: { exportSnippets: refuseCall, importSnippets: refuseCall },
    cipher: { seal: refuseCall, open: refuseCall },
    persistence: {
      restore: () => ({ tags: kept.tags ?? {}, entries: kept.entries ?? [] }),
      persist: (_name, library): void => void writes.push(library)
    },
    desk: {
      detect: () => 'text',
      bindingOf: refuseCall,
      pickTextFile: refuseCall,
      trustedKeys: refuseCall,
      refusalText: refuseCall,
      markNewRow: refuseCall,
      forgetSidebarTag: (): void => undefined,
      savedDiffs: {
        countTagged: () => 0,
        removeTagged: (): void => undefined,
        dropTag: (): void => undefined
      }
    }
  }
}

// The real snippet store over a library that was kept, its writes counted.
export function openTagWorld(kept: Kept = {}): TagWorld {
  const writes: unknown[] = []
  const pinia = createPinia()
  const store = createSnippetStore(portsOver(kept, writes))(pinia)
  return { store, pinia, savesCount: () => writes.length }
}
