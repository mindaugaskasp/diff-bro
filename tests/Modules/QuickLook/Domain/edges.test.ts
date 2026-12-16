import { describe, expect, it } from 'vitest'
import { isInlineEditable } from '../../../../src/Modules/QuickLook/Domain/isInlineEditable'
import { rowMark } from '../../../../src/Modules/QuickLook/Domain/rowMark'

const marking = { isToolsOpen: false, iconOf: (lang: string): string => `icon:${lang}` }

describe('a snippet row that says nothing of its language', () => {
  it('is edited in the launcher, and is marked as plain text is', () => {
    expect(isInlineEditable({ kind: 'snippet' })).toBe(true)
    expect(rowMark({ kind: 'snippet' }, marking)).toEqual({
      icon: 'icon:',
      hue: 'snippet',
      isBare: false,
      badge: null
    })
  })
})

describe('a row that carries no icon', () => {
  it('leads with none', () => {
    expect(rowMark({ kind: 'command' }, marking)).toEqual({
      icon: '',
      hue: null,
      isBare: false,
      badge: null
    })
    expect(rowMark({ kind: 'label' }, marking).icon).toBe('')
  })
})
