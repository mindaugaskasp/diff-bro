import { describe, it, expect } from 'vitest'
import {
  dotTags,
  enterHintKey,
  isInlineEditable,
  rowMark
} from '../../../src/renderer/src/utils/quickLookRow'

const snippet = (over = {}) => ({ kind: 'snippet', id: 's', name: 'S', lang: 'json', ...over })

describe('rowMark', () => {
  it('gives a snippet its type icon in the snippet hue', () => {
    expect(rowMark(snippet())).toEqual({ icon: 'braces', hue: 'snippet', bare: false })
  })

  it('marks plain text too, which the launcher lists with a blank language', () => {
    expect(rowMark(snippet({ lang: '' })).icon).toBe('file-text')
  })

  it('draws a tool and the create row on a neutral well', () => {
    expect(rowMark({ kind: 'command', icon: 'hash' })).toEqual({
      icon: 'hash',
      hue: null,
      bare: false
    })
    expect(rowMark({ kind: 'create' })).toEqual({ icon: 'plus', hue: null, bare: false })
  })

  it('leaves the tools header a bare chevron that follows its state', () => {
    expect(rowMark({ kind: 'tools' }, false)).toEqual({
      icon: 'chevron-right',
      hue: null,
      bare: true
    })
    expect(rowMark({ kind: 'tools' }, true).icon).toBe('chevron-down')
  })
})

describe('dotTags', () => {
  it('drops the automatic format tag, which the icon already says', () => {
    expect(dotTags(snippet({ tags: ['json', 'config', 'frontend'] }))).toEqual([
      'config',
      'frontend'
    ])
  })

  it('stops at three, and survives a row with no tags', () => {
    expect(dotTags(snippet({ tags: ['a', 'b', 'c', 'd'] }))).toEqual(['a', 'b', 'c'])
    expect(dotTags({ kind: 'tools' })).toEqual([])
  })
})

describe('isInlineEditable', () => {
  it('is true for an ordinary snippet', () => {
    expect(isInlineEditable(snippet())).toBe(true)
  })

  it('is false for what only the main window can show, a secret, or anything else', () => {
    expect(isInlineEditable(snippet({ lang: 'mermaid' }))).toBe(false)
    expect(isInlineEditable(snippet({ lang: 'claude' }))).toBe(false)
    expect(isInlineEditable(snippet({ secret: true }))).toBe(false)
    expect(isInlineEditable({ kind: 'command' })).toBe(false)
    expect(isInlineEditable(null)).toBe(false)
  })
})

describe('enterHintKey', () => {
  it('says what Enter does on each kind of row', () => {
    expect(enterHintKey(snippet())).toBe('quickLookResults.enter.edit')
    expect(enterHintKey(snippet({ lang: 'mermaid' }))).toBe('quickLookResults.enter.open')
    expect(enterHintKey({ kind: 'command' })).toBe('quickLookResults.enter.open')
    expect(enterHintKey({ kind: 'create' })).toBe('quickLookResults.enter.create')
  })

  it('follows the tools header as it opens and shuts', () => {
    expect(enterHintKey({ kind: 'tools' }, false)).toBe('quickLookResults.enter.show')
    expect(enterHintKey({ kind: 'tools' }, true)).toBe('quickLookResults.enter.hide')
  })

  it('has nothing to say with no row', () => {
    expect(enterHintKey(null)).toBe(null)
  })
})
