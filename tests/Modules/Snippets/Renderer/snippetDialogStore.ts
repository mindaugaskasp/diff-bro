import { type Pinia, createPinia } from 'pinia'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { createSnippetStore } from '../../../../src/Modules/Snippets/Renderer/Library/createSnippetStore'
import type { SnippetStore } from '../../../../src/Modules/Snippets/Renderer/Library/SnippetStore'
import type { SnippetStorePorts } from '../../../../src/Modules/Snippets/Renderer/Library/SnippetStorePorts'

export interface DialogWorld {
  readonly pinia: Pinia
  readonly store: SnippetStore
  // Saved diffs by name, with their tags: the rest of the window's library.
  readonly diffs: Map<string, string[]>
  readonly forgottenTags: string[]
}

const notInThisTest = (): never => {
  throw new Error('not part of this test')
}

function deskOver(world: Pick<DialogWorld, 'diffs' | 'forgottenTags'>): SnippetStorePorts['desk'] {
  const { diffs, forgottenTags } = world
  const carrying = (tag: string): string[] =>
    [...diffs].filter(([, tags]) => tags.includes(tag)).map(([name]) => name)
  return {
    detect: () => 'plaintext',
    bindingOf: ({ id }) => id,
    pickTextFile: notInThisTest,
    trustedKeys: notInThisTest,
    refusalText: (code) => code,
    markNewRow: (): void => undefined,
    forgetSidebarTag: (tag): void => {
      forgottenTags.push(tag)
    },
    savedDiffs: {
      countTagged: (tag) => carrying(tag).length,
      removeTagged: (tag): void => {
        for (const name of carrying(tag)) diffs.delete(name)
      },
      dropTag: (tag): void => {
        for (const [name, tags] of diffs)
          diffs.set(
            name,
            tags.filter((kept) => kept !== tag)
          )
      }
    }
  }
}

// A snippet store over nothing kept, reaching only the saved diffs of the
// rest of the window; sealing and the snippet file are not part of a dialog.
export function openDialogWorld(): DialogWorld {
  const diffs = new Map<string, string[]>()
  const forgottenTags: string[] = []
  const ports: SnippetStorePorts = {
    client: { exportSnippets: notInThisTest, importSnippets: notInThisTest },
    cipher: { seal: notInThisTest, open: notInThisTest },
    persistence: { restore: () => null, persist: (): void => undefined },
    desk: deskOver({ diffs, forgottenTags })
  }
  const pinia = createPinia()
  const store = createSnippetStore(ports)(pinia)
  return { pinia, store, diffs, forgottenTags }
}

export const snippetNamed = (id: string, tags: string[] = []): SnippetEntry => ({
  id,
  name: id,
  ['secret']: false,
  tags,
  history: []
})
