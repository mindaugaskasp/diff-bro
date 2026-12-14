import { describe, expect, it } from 'vitest'
import { snippetRow } from '../../../../../src/Modules/Claude/Domain/Library/snippetRow'

describe('snippetRow', () => {
  it('shows a snippet by its metadata, never its contents', () => {
    const entry = {
      id: 's1',
      name: 'Fix',
      language: 'sql',
      tags: ['db'],
      updatedAt: 9,
      sealed: 'x'
    }
    expect(snippetRow(entry)).toEqual({
      id: 's1',
      name: 'Fix',
      language: 'sql',
      tags: ['db'],
      updatedAt: 9
    })
  })

  it('shows the detected language of an automatic one', () => {
    expect(snippetRow({ language: 'auto', detected: 'json' })['language']).toBe('json')
  })

  it('shows no language for an automatic one nothing was detected in', () => {
    expect(snippetRow({ language: 'auto' })['language']).toBeNull()
  })

  it('falls back to when it was made for one never updated', () => {
    expect(snippetRow({ createdAt: 3 })['updatedAt']).toBe(3)
  })
})
