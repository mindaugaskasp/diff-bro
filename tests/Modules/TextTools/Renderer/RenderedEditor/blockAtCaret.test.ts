import { describe, expect, it } from 'vitest'
import { blockAtCaret } from '../../../../../src/Modules/TextTools/Renderer/RenderedEditor/blockAtCaret'

function rootWith(...children: readonly Node[]): HTMLElement {
  const root = document.createElement('div')
  root.append(...children)
  document.body.replaceChildren(root)
  return root
}

function caretAt(node: Node, offset: number): Range {
  const range = document.createRange()
  range.setStart(node, offset)
  range.collapse(true)
  return range
}

function paragraph(text: string): HTMLElement {
  const element = document.createElement('p')
  element.textContent = text
  return element
}

describe('the block that holds the caret', () => {
  it('is the block the caret is inside', () => {
    const second = paragraph('two')
    const root = rootWith(paragraph('one'), second)
    expect(blockAtCaret(root, caretAt(second.firstChild ?? second, 1))).toBe(second)
  })

  it('is the block after the caret when it sits between blocks of the root', () => {
    const first = paragraph('one')
    const root = rootWith(first, paragraph('two'))
    expect(blockAtCaret(root, caretAt(root, 0))).toBe(first)
  })

  it('is the last block when the caret sits past every one', () => {
    const last = paragraph('two')
    const root = rootWith(paragraph('one'), last)
    expect(blockAtCaret(root, caretAt(root, 2))).toBe(last)
  })

  it('is nothing in an empty root', () => {
    const root = rootWith()
    expect(blockAtCaret(root, caretAt(root, 0))).toBeNull()
  })

  it('is nothing at a node that is no block', () => {
    const root = rootWith(document.createComment('note'))
    expect(blockAtCaret(root, caretAt(root, 0))).toBeNull()
  })

  it('wraps the loose run around the caret into one paragraph', () => {
    const text = document.createTextNode('loose ')
    const strong = document.createElement('strong')
    const root = rootWith(paragraph('before'), strong, text, document.createElement('em'))
    const block = blockAtCaret(root, caretAt(text, 2))
    expect(block?.className).toBe('ji-p')
    expect(block?.childNodes).toHaveLength(3)
    expect(block?.firstChild).toBe(strong)
    expect(root.children).toHaveLength(2)
  })

  it('is nothing for a caret outside the root', () => {
    const root = rootWith(paragraph('one'))
    const outside = paragraph('out')
    document.body.append(outside)
    expect(blockAtCaret(root, caretAt(outside, 0))).toBeNull()
  })
})
