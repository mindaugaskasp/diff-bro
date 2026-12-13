import { beforeEach, describe, expect, it } from 'vitest'
import { entryAtCaret } from '../../../../../src/Modules/TextTools/Renderer/RenderedEditor/entryAtCaret'

function rootWith(...children: readonly Node[]): HTMLElement {
  const root = document.createElement('div')
  root.append(...children)
  document.body.replaceChildren(root)
  return root
}

function entryOf(text: string): HTMLElement {
  const entry = document.createElement('li')
  entry.textContent = text
  return entry
}

function putCaret(node: Node, offset: number): void {
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.collapse(node, offset)
}

beforeEach(() => {
  window.getSelection()?.removeAllRanges()
})

describe('the list entry that holds the caret', () => {
  it('is nothing with no caret in the root', () => {
    expect(entryAtCaret(rootWith(entryOf('one')))).toBeNull()
  })

  it('is found from a caret in its text', () => {
    const entry = entryOf('one')
    const root = rootWith(entry)
    putCaret(entry.firstChild ?? entry, 1)
    expect(entryAtCaret(root)).toBe(entry)
  })

  it('is found from a caret on the entry element itself', () => {
    const entry = entryOf('')
    const root = rootWith(entry)
    putCaret(entry, 0)
    expect(entryAtCaret(root)).toBe(entry)
  })

  it('is nothing for a caret in text outside any entry', () => {
    const loose = document.createTextNode('loose')
    const root = rootWith(loose, entryOf('one'))
    putCaret(loose, 2)
    expect(entryAtCaret(root)).toBeNull()
  })
})
