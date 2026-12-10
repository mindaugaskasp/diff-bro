import { describe, it, expect } from 'vitest'
import { rowKind } from '../../../src/renderer/src/utils/rowKind'
import { ICONS } from '../../../src/Shared/Ui/Icons/icons'
import { EXPLICIT_LANGUAGES } from '../../../src/shared-legacy/snippetLanguages'
import en from '../../../src/shared-legacy/i18n/en.json'

const message = (key) => key.split('.').reduce((node, part) => node?.[part], en)
const DIFF_FORMATS = ['json', 'yaml', 'xml', 'excel', 'csv', 'mermaid']

describe('rowKind', () => {
  it('gives every snippet language and diff format a drawable icon and a catalogue label', () => {
    for (const id of [...EXPLICIT_LANGUAGES, ...DIFF_FORMATS]) {
      const { icon, labelKey } = rowKind(id)
      expect(ICONS[icon], `${id} → ${icon}`).toBeDefined()
      expect(typeof message(labelKey), `${id} → ${labelKey}`).toBe('string')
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
    expect(message(rowKind('claude').labelKey)).toBe('Claude prompt')
    expect(message(rowKind('mermaid').labelKey)).toBe('Diagram')
    expect(message(rowKind('excel').labelKey)).toBe('Spreadsheet')
    expect(message(rowKind('php').labelKey)).toBe('PHP')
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
})
