import { describe, expect, it } from 'vitest'
import { EXPLICIT_LANGUAGES, catalogueMessage, isDrawableIcon, rowKind } from './subject'

const DIFF_FORMATS = ['json', 'yaml', 'xml', 'excel', 'csv', 'mermaid']

describe('rowKind', () => {
  it('gives every snippet language and diff format a drawable icon and a catalogue label', () => {
    for (const id of [...EXPLICIT_LANGUAGES, ...DIFF_FORMATS]) {
      const { icon, labelKey } = rowKind(id)
      expect(isDrawableIcon(icon), `${id} → ${icon}`).toBe(true)
      expect(typeof catalogueMessage(labelKey), `${id} → ${labelKey}`).toBe('string')
    }
  })

  it('groups languages into families by icon', () => {
    expect(rowKind('claude').icon).toBe('message')
    expect(rowKind('sql').icon).toBe('database')
    expect(rowKind('mermaid').icon).toBe('diagram')
    expect(rowKind('yaml').icon).toBe('braces')
    expect(rowKind('excel').icon).toBe('table')
    expect(rowKind('php').icon).toBe('code')
    expect(rowKind('curl').icon).toBe('terminal')
    expect(rowKind('jira').icon).toBe('list')
    expect(rowKind('url').icon).toBe('link')
  })

  it('names the kind in a short word, not the picker label', () => {
    expect(catalogueMessage(rowKind('claude').labelKey)).toBe('Claude prompt')
    expect(catalogueMessage(rowKind('mermaid').labelKey)).toBe('Diagram')
    expect(catalogueMessage(rowKind('excel').labelKey)).toBe('Spreadsheet')
    expect(catalogueMessage(rowKind('php').labelKey)).toBe('PHP')
  })

  it('is case- and whitespace-insensitive', () => {
    expect(rowKind('  Python ')).toEqual(rowKind('python'))
  })

  it('reads an empty, missing or unknown id as plain text', () => {
    const plain = { icon: 'file-text', labelKey: 'language.plaintext' }
    for (const id of [null, undefined, '', '  ', 'plaintext', 'kotlin']) {
      expect(rowKind(id)).toEqual(plain)
    }
  })

  it('reads a name an object inherits as plain text, not as a kind', () => {
    expect(rowKind('toString')).toEqual({ icon: 'file-text', labelKey: 'language.plaintext' })
    expect(rowKind('constructor')).toEqual({ icon: 'file-text', labelKey: 'language.plaintext' })
  })

  it('pairs each kind with its icon and its label', () => {
    expect(rowKind('markdown')).toEqual({ icon: 'file-text', labelKey: 'language.markdown' })
    expect(rowKind('shell')).toEqual({ icon: 'terminal', labelKey: 'rowKind.shell' })
    expect(rowKind('csv')).toEqual({ icon: 'table', labelKey: 'rowKind.csv' })
  })
})
