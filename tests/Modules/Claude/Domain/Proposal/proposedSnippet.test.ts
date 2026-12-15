import { describe, expect, it } from 'vitest'
import { proposedSnippet } from '../../../../../src/Modules/Claude/Domain/Proposal/proposedSnippet'

describe('proposedSnippet', () => {
  it('reads the snippet a proposal would become', () => {
    const body = { name: 'Fix', content: 'select 1', language: 'sql', tags: ['db', 7] }
    expect(proposedSnippet(body)).toEqual({
      name: 'Fix',
      content: 'select 1',
      language: 'sql',
      tags: ['db', '7']
    })
  })

  it('reads text that is not text as empty, and leaves out what was not named', () => {
    expect(proposedSnippet({ name: 1, content: [] })).toEqual({
      name: '',
      content: '',
      language: undefined,
      tags: undefined
    })
  })
})
