import { createPinia } from 'pinia'
import type { Result } from '../../../../src/Shared/Kernel/Result'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { createSnippetStore } from '../../../../src/Modules/Snippets/Renderer/Library/createSnippetStore'
import type { SnippetStore } from '../../../../src/Modules/Snippets/Renderer/Library/SnippetStore'
import type { Box } from '../../../../src/Modules/Snippets/Renderer/Library/Box'
import type { Cipher } from '../../../../src/Modules/Snippets/Renderer/Library/Cipher'
import type { SnippetStorePorts } from '../../../../src/Modules/Snippets/Renderer/Library/SnippetStorePorts'

type Picked = { readonly name?: unknown; readonly content?: unknown } | null

export interface LibraryWorld {
  readonly store: SnippetStore
  // Each sealed text by its box.
  readonly texts: Map<string, string>
  readonly openedBoxes: Box[]
  readonly bindings: string[]
  readonly persistCount: () => number
  readonly notices: string[]
}

interface Kept {
  readonly entries?: readonly SnippetEntry[]
  readonly tags?: Readonly<Record<string, { color: string; rank: number }>>
  readonly texts?: Readonly<Record<string, string>>
  readonly picked?: Picked
  // The keychain refuses, so nothing seals.
  readonly isLocked?: boolean
  // The keychain refuses to open, too; a box named refused… never opens.
  readonly isOpenRefused?: boolean
  // What the file holds does not parse as a library.
  readonly isUnreadable?: boolean
}

type Sealing = Omit<LibraryWorld, 'store' | 'persistCount' | 'notices'>

function sealerOver({ texts, bindings }: Sealing, isLocked: boolean): Cipher['seal'] {
  return (text, bound): Promise<Result<Box, string>> => {
    if (isLocked) return Promise.resolve(err('locked'))
    const box = { iv: `iv-${texts.size.toString()}`, ['data']: `box-${texts.size.toString()}` }
    texts.set(box.data, text)
    bindings.push(bound)
    return Promise.resolve(ok(box))
  }
}

function openerOver({ texts, openedBoxes, bindings }: Sealing, isRefused: boolean): Cipher['open'] {
  return (box, bound): Promise<Result<string | null, string>> => {
    if (isRefused || box.data.startsWith('refused')) return Promise.resolve(err('locked'))
    openedBoxes.push(box)
    bindings.push(bound)
    return Promise.resolve(ok(texts.get(box.data) ?? null))
  }
}

function deskOver(
  ...[picked, isUnreadable, notices]: [Picked, boolean, string[]]
): SnippetStorePorts['desk'] {
  return {
    isLibraryUnreadable: () => isUnreadable,
    notify: (text): void => {
      notices.push(text)
    },
    detect: () => 'plaintext',
    bindingOf: ({ id, salt, createdAt, isSecret }) =>
      [id, salt, createdAt, ...(isSecret === undefined ? [] : [isSecret ? 'secret' : 'open'])].join(
        '|'
      ),
    pickTextFile: () => Promise.resolve(picked),
    trustedKeys: () => Promise.resolve([]),
    refusalText: (code) => code,
    markNewRow: (): void => undefined,
    forgetSidebarTag: (): void => undefined,
    savedDiffs: {
      countTagged: () => 0,
      removeTagged: (): void => undefined,
      dropTag: () => undefined
    }
  }
}

// A snippet store over a library some file held, sealing with a script that
// opens whatever it sealed.
export function openLibraryWorld(kept: Kept = {}): LibraryWorld {
  const texts = new Map(Object.entries(kept.texts ?? {}))
  const sealing: Sealing = {
    texts,
    openedBoxes: [],
    bindings: []
  }
  const stored = { tags: kept.tags ?? {}, entries: kept.entries ?? [] }
  let persisted = 0
  const notices: string[] = []
  const ports: SnippetStorePorts = {
    client: {
      exportSnippets: () => Promise.resolve(ok({ path: '/out/snippets' })),
      importSnippets: () => Promise.resolve(err('cancelled'))
    },
    cipher: {
      seal: sealerOver(sealing, kept.isLocked === true),
      open: openerOver(sealing, kept.isOpenRefused === true)
    },
    persistence: {
      restore: () => structuredClone(stored),
      persist: (): void => {
        persisted += 1
      }
    },
    desk: deskOver(kept.picked ?? null, kept.isUnreadable === true, notices)
  }
  const store = createSnippetStore(ports)(createPinia())
  return { ...sealing, store, persistCount: () => persisted, notices }
}

export const keptSnippet = (fields: Partial<SnippetEntry> & { name: string }): SnippetEntry => ({
  ['secret']: false,
  tags: [],
  history: [],
  ...fields
})
