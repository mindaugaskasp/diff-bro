import { describe, expect, it } from 'vitest'
import { enterHintKey } from '../../../../src/Modules/QuickLook/Domain/enterHintKey'
import { rowMark } from '../../../../src/Modules/QuickLook/Domain/rowMark'

const marking = { isToolsOpen: false, iconOf: (lang: string): string => `icon-${lang}` }

describe('the mark a row trails', () => {
  it('is a lock on a secret, and the way out on a row Enter takes to the main window', () => {
    expect(rowMark({ kind: 'snippet', lang: 'sql', isSecret: true }, marking).badge).toBe('lock')
    expect(rowMark({ kind: 'snippet', lang: 'claude' }, marking).badge).toBe('external-link')
    expect(rowMark({ kind: 'snippet', lang: 'sql' }, marking)).toEqual({
      icon: 'icon-sql',
      hue: 'snippet',
      isBare: false,
      badge: null
    })
  })

  it('hues a tool by its group, and turns the library chevron as it opens', () => {
    expect(rowMark({ kind: 'command', icon: 'braces', hue: 'format' }, marking).hue).toBe('format')
    expect(rowMark({ kind: 'command' }, marking)).toEqual({
      icon: '',
      hue: null,
      isBare: false,
      badge: null
    })
    expect(rowMark({ kind: 'library' }, { ...marking, isLibraryOpen: true }).icon).toBe(
      'chevron-down'
    )
    expect(rowMark({ kind: 'library' }, marking).icon).toBe('chevron-right')
  })
})

describe('what Enter does on the library fold', () => {
  it('shows it, or hides it once open', () => {
    expect(enterHintKey({ kind: 'library' }, { isToolsOpen: false })).toBe(
      'quickLookResults.enter.show'
    )
    expect(enterHintKey({ kind: 'library' }, { isToolsOpen: false, isLibraryOpen: true })).toBe(
      'quickLookResults.enter.hide'
    )
  })
})
