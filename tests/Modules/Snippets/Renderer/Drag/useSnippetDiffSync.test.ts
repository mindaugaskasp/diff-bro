import { describe, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import type { SnippetSide } from '../../../../../src/Modules/Snippets/Domain/Drag/snippetSource'
import { useSnippetDiffSync } from '../../../../../src/Modules/Snippets/Renderer/Drag/useSnippetDiffSync'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

const settle = async (): Promise<void> => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
}

describe('a comparison side taken from a snippet a file kept without a nonce', () => {
  it('follows the next edit of that snippet', async () => {
    const { store } = openLibraryWorld({
      entries: [keptSnippet({ id: 'linked', name: 'Query', ['data']: 'old-box' })],
      texts: { ['old-box']: 'select 1' }
    })
    const received: SnippetSide[] = []
    effectScope().run(() => {
      useSnippetDiffSync(store, {
        snippetIdOf: (side) => (side === 'left' ? 'linked' : null),
        receive: (_side, source): void => {
          received.push(source)
        }
      })
    })
    await store.update('linked', { content: 'select 2' })
    await settle()
    expect(received.map((side) => side.content)).toEqual(['select 2'])
  })
})
