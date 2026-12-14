import { describe, expect, it } from 'vitest'
import { restoredDrafts } from '../../../../../src/Modules/Snippets/Renderer/SnippetFile/restoredDrafts'

describe('the drafts of a bundle whose snippets are not all objects', () => {
  it('restores only the ones that are', () => {
    const bundle = { snippets: [null, 'echo hi', 7, { content: 'select 1' }] }
    expect(restoredDrafts(bundle).map((draft) => draft.content)).toEqual(['select 1'])
  })
})
