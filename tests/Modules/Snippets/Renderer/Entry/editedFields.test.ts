import { describe, expect, it } from 'vitest'
import { editedFields } from '../../../../../src/Modules/Snippets/Renderer/Entry/editedFields'
import { keptSnippet } from '../libraryWorld'

describe('an edit to a snippet a file kept without a language', () => {
  it('names no language either', () => {
    const entry = keptSnippet({ name: 'Notes' })
    const edited = {
      box: { iv: 'iv-1', ['data']: 'box-1' },
      detected: 'plaintext',
      tags: undefined,
      now: 5
    }
    const fields = editedFields(entry, { content: 'text' }, edited)
    expect(fields).not.toHaveProperty('language')
    expect(fields).toMatchObject({ name: 'Notes', detected: 'plaintext', updatedAt: 5 })
  })
})
