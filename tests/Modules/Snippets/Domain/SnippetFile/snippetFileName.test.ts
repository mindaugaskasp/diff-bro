import { describe, expect, it } from 'vitest'
import { snippetFileName } from '../../../../../src/Modules/Snippets/Domain/SnippetFile/snippetFileName'

describe('snippetFileName', () => {
  it('keeps letters, digits, dots, dashes and underscores', () => {
    expect(snippetFileName('ops-2.db_prod')).toBe('ops-2.db_prod.diffbrosnip')
  })

  it('makes each run of anything else one underscore', () => {
    expect(snippetFileName('ops / db:prod')).toBe('ops_db_prod.diffbrosnip')
    expect(snippetFileName('../../etc')).toBe('.._.._etc.diffbrosnip')
  })

  it.each([[undefined], [null], [''], [7], [{}]])('falls back for %j', (asked) => {
    expect(snippetFileName(asked)).toBe('diffbro-snippets.diffbrosnip')
  })
})
