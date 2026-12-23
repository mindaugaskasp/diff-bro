import { describe, expect, it } from 'vitest'
import { orderedStart } from '../../../../../src/Modules/TextTools/Domain/Markup/orderedStart'
import { parseMarkdown } from '../../../../../src/Modules/TextTools/Domain/Markup/parseMarkdown'

describe('orderedStart', () => {
  it('starts a numbered list at one', () => {
    expect(orderedStart(parseMarkdown('1. one\n2. two'), 0)).toBe(1)
  })

  it('carries the count on past the lists nested under the last item', () => {
    const blocks = parseMarkdown(
      '1. one\n2. two\n   - under two\n3. three\n   - under three\n4. four'
    )
    expect(blocks.map((_block, index) => orderedStart(blocks, index))).toEqual([1, 1, 3, 1, 4])
  })

  it('counts only the outermost items of the list it continues', () => {
    const blocks = parseMarkdown('1. one\n   1. inner\n   - under\n2. two')
    expect(orderedStart(blocks, 2)).toBe(2)
  })

  it('starts again after a bulleted list of its own level, or anything that is no list', () => {
    expect(orderedStart(parseMarkdown('1. one\n- dot\n1. again'), 2)).toBe(1)
    expect(orderedStart(parseMarkdown('1. one\n\ntext\n\n1. again'), 2)).toBe(1)
    expect(orderedStart(parseMarkdown('- dot\n  - under\n1. one'), 2)).toBe(1)
  })

  it('reads a draft that states no depth as outermost, and one with no items as no list to continue', () => {
    const drafts = [
      { type: 'list', isOrdered: true, items: [{}, {}] },
      { type: 'list', items: [{ depth: 2 }] },
      { type: 'list', isOrdered: true },
      null,
      { type: 'list', isOrdered: true }
    ]
    expect(drafts.map((_draft, index) => orderedStart(drafts, index))).toEqual([1, 1, 3, 1, 1])
  })
})
