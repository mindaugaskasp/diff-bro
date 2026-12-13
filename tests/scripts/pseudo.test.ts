import { describe, expect, it } from 'vitest'
import { isStaleGenerated, pseudoText, pseudoTree } from '../../scripts/lib/pseudo.mjs'

describe('pseudoText', () => {
  it('brackets the message so an untranslated literal stands out', () => {
    const pseudo = pseudoText('Save')
    expect(pseudo.startsWith('[')).toBe(true)
    expect(pseudo.endsWith(']')).toBe(true)
  })

  it('accents the letters, leaving the word recognizable', () => {
    const pseudo = pseudoText('Save')
    expect(pseudo).not.toContain('Save')
    expect(pseudo).toMatch(/[ŠŞŚ].*[àáâ]/u)
  })

  it('pads, so a container that cannot take a longer language overflows here', () => {
    const pseudo = pseudoText('Open Left')
    expect(pseudo.length).toBeGreaterThan('Open Left'.length * 1.3)
  })

  // A mangled placeholder renders as literal text instead of the value.
  it('leaves an interpolation placeholder untouched', () => {
    expect(pseudoText('Sealed diff: {name}')).toContain('{name}')
    expect(pseudoText('Hello {name}, you have {n} files')).toContain('{name}')
    expect(pseudoText('Hello {name}, you have {n} files')).toContain('{n}')
  })

  it('keeps the plural separator, which is message syntax and not text', () => {
    const pseudo = pseudoText('no files | one file | {n} files')
    expect(pseudo.split('|')).toHaveLength(3)
  })

  it('keeps newlines, which carry layout in native dialogs', () => {
    expect(pseudoText('One\n\nTwo')).toContain('\n\n')
  })

  it('does not accent digits or punctuation', () => {
    expect(pseudoText('Zoom 100%')).toContain('100%')
  })
})

describe('pseudoTree', () => {
  it('walks nested groups and transforms only the leaves', () => {
    expect(pseudoTree({ menu: { file: { title: 'File' } }, common: { save: 'Save' } })).toEqual({
      menu: { file: { title: pseudoText('File') } },
      common: { save: pseudoText('Save') }
    })
  })

  // A golden, not a self-comparison: a /g/ regex carrying lastIndex between calls is the risk.
  it('is deterministic, so a committed en-XA.json has a stable diff', () => {
    expect(pseudoTree({ a: 'Hello {x}', b: { c: 'World' } })).toEqual({
      a: '[Ĥéłłō {x} ·øé]',
      b: { c: '[Ŵōřłđ ·ø]' }
    })
  })
})

// A Windows checkout hands the generated file back as CRLF; a byte compare called it stale.
describe('isStaleGenerated', () => {
  const expected = '{\n  "a": "b"\n}\n'

  it('accepts a Windows checkout of an up-to-date file', () => {
    expect(isStaleGenerated(expected.replaceAll('\n', '\r\n'), expected)).toBe(false)
  })

  it('still reports a file that genuinely differs', () => {
    expect(isStaleGenerated('{\n  "a": "CHANGED"\n}\n', expected)).toBe(true)
  })

  it('reports a missing file as stale', () => {
    expect(isStaleGenerated(null, expected)).toBe(true)
  })
})
