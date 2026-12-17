import { afterEach, describe, expect, it, vi } from 'vitest'
import { tagRoomOf } from '../../../../../src/Modules/Snippets/Renderer/Row/tagRoomOf'
import { layoutOf } from './layoutOf'

afterEach(() => {
  vi.restoreAllMocks()
})

function metaOf(markup: readonly string[]): HTMLElement {
  const meta = document.createElement('span')
  meta.className = 'row-meta'
  for (const name of markup) {
    const child = document.createElement('span')
    child.className = name
    meta.append(child)
  }
  return meta
}

describe('the room a row’s second line has for its tags', () => {
  it('is read off the line: its width, where the tags start, each tag and the count', () => {
    const meta = metaOf(['row-kind', 'tag-word', 'tag-word', 'tw-more', 'tw-size'])
    meta.style.columnGap = '8px'
    layoutOf({
      available: 200,
      boxes: {
        '.row-meta': { left: 60, width: 200 },
        '.tag-word': { left: 130, width: 42 },
        '.tw-size': { left: 0, width: 14 }
      }
    })
    expect(tagRoomOf(meta)).toEqual({
      available: 200,
      start: 70,
      gap: 8,
      more: 14,
      widths: [42, 42]
    })
  })

  it('has no gap, no count and no start where the line has none', () => {
    layoutOf({ available: 120, boxes: {} })
    expect(tagRoomOf(metaOf(['row-kind']))).toEqual({
      available: 120,
      start: 0,
      gap: 0,
      more: 0,
      widths: []
    })
  })
})
