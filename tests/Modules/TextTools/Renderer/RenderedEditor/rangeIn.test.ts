import { beforeEach, describe, expect, it } from 'vitest'
import { rangeIn } from '../../../../../src/Modules/TextTools/Renderer/RenderedEditor/rangeIn'

function rootWithText(text: string): HTMLElement {
  const root = document.createElement('div')
  root.textContent = text
  document.body.replaceChildren(root)
  return root
}

beforeEach(() => {
  window.getSelection()?.removeAllRanges()
})

describe('the selection inside a root', () => {
  it('is the range that starts in the root', () => {
    const root = rootWithText('abc')
    window.getSelection()?.collapse(root.firstChild, 1)
    expect(rangeIn(root)?.startOffset).toBe(1)
  })

  it('is nothing without a selection', () => {
    expect(rangeIn(rootWithText('abc'))).toBeNull()
  })

  it('is nothing for a selection elsewhere', () => {
    const root = rootWithText('abc')
    const outside = document.createElement('p')
    outside.textContent = 'out'
    document.body.append(outside)
    window.getSelection()?.collapse(outside.firstChild, 0)
    expect(rangeIn(root)).toBeNull()
  })

  it('is nothing in a document with no window', () => {
    const windowless = document.implementation.createHTMLDocument('')
    const root = windowless.createElement('div')
    windowless.body.append(root)
    expect(rangeIn(root)).toBeNull()
  })
})
