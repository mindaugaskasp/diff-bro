import { describe, expect, it } from 'vitest'
import { shortTabLabel } from '../../../../../src/Modules/Tabs/Domain/Name/shortTabLabel'

const labelOf = (title: string): string => shortTabLabel({ title })

describe('shortTabLabel', () => {
  it('says an extension both names share once', () => {
    expect(labelOf('before.csv ↔ after.csv')).toBe('before ↔ after.csv')
    expect(labelOf('app.config.json ↔ app.prod.json')).toBe('app.config ↔ app.prod.json')
    expect(labelOf('.eslintrc.json ↔ old.json')).toBe('.eslintrc ↔ old.json')
  })

  it('keeps both names where the extensions differ', () => {
    expect(labelOf('before.csv ↔ after.tsv')).toBe('before.csv ↔ after.tsv')
    expect(labelOf('before.CSV ↔ after.csv')).toBe('before.CSV ↔ after.csv')
  })

  it('keeps names that have no extension', () => {
    expect(labelOf('Makefile ↔ Makefile')).toBe('Makefile ↔ Makefile')
    expect(labelOf('prod config ↔ staging config')).toBe('prod config ↔ staging config')
    expect(labelOf('notes.txt ↔ notes')).toBe('notes.txt ↔ notes')
  })

  it('keeps a dotfile whole', () => {
    expect(labelOf('.env ↔ .env')).toBe('.env ↔ .env')
    expect(labelOf('a.env ↔ .env')).toBe('a.env ↔ .env')
  })

  it('keeps a name that is not a pair', () => {
    expect(labelOf('before.csv')).toBe('before.csv')
    expect(labelOf('Pasted text')).toBe('Pasted text')
    expect(labelOf('const total = 1.5')).toBe('const total = 1.5')
    expect(labelOf('a.csv ↔ b.csv ↔ c.csv')).toBe('a.csv ↔ b.csv ↔ c.csv')
  })

  it('keeps a name the reader typed', () => {
    expect(shortTabLabel({ title: 'a.csv ↔ b.csv', customTitle: 'March report' })).toBe(
      'March report'
    )
    expect(shortTabLabel({ title: 'x', customTitle: 'a.csv ↔ b.csv' })).toBe('a.csv ↔ b.csv')
  })

  it('calls a tab with no name Untitled', () => {
    expect(shortTabLabel(null)).toBe('Untitled')
    expect(shortTabLabel({ title: '', customTitle: '' })).toBe('Untitled')
  })
})
