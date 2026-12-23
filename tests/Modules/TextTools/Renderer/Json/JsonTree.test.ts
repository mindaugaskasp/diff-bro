import { describe, expect, it } from 'vitest'
import JsonTree from '../../../../../src/Modules/TextTools/Renderer/Json/JsonTree.vue'
import { type Panel, mountPart, textOf } from '../ToolPanel/toolPanel'

const rowsOf = (tree: Panel): string[] =>
  tree.findAll('.jt-row, .jt-close').map((row) => textOf(row))

function leafOf(tree: Panel): Element {
  const leaf = tree.root.querySelector('.jt-val')
  if (!leaf) throw new Error('no leaf')
  return leaf
}

describe('JsonTree', () => {
  it('opens the first two levels, with keys, indices and closing braces', () => {
    const tree = mountPart(JsonTree, { tree: { list: [1, { deep: true }] } })
    expect(rowsOf(tree)).toEqual(['{', 'list:[', '0:1', '1:{1}', ']', '}'])
    const pads = tree.findAll('.jt-row').map((row) => row.style.paddingLeft)
    expect(pads).toEqual(['8px', '22px', '36px', '36px'])
  })

  it('folds and unfolds a container when its row is clicked, counting what it holds', async () => {
    const tree = mountPart(JsonTree, { tree: ['a', 'b'] })
    tree.find('.jt-row.clickable').click()
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['[2]'])
    tree.find('.jt-row').click()
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['[', '0:"a"', '1:"b"', ']'])
  })

  it('folds from the keyboard: its row is a button that says whether it is open', async () => {
    const tree = mountPart(JsonTree, { tree: ['a'] })
    const row = tree.find('.jt-row')
    expect([row.getAttribute('role'), row.tabIndex, row.getAttribute('aria-expanded')]).toEqual([
      'button',
      0,
      'true'
    ])
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }))
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['[1]'])
    expect(row.getAttribute('aria-expanded')).toBe('false')
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }))
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['[', '0:"a"', ']'])
    const leaf = tree.findAll('.jt-row')[1]
    expect([leaf?.hasAttribute('role'), leaf?.hasAttribute('tabindex')]).toEqual([false, false])
  })

  it('does nothing when a leaf is clicked', async () => {
    const tree = mountPart(JsonTree, { tree: 7 })
    const row = tree.find('.jt-row')
    expect(row.classList.contains('clickable')).toBe(false)
    row.click()
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['7'])
  })

  it('draws each kind of leaf in its own class', () => {
    expect(leafOf(mountPart(JsonTree, { tree: null })).className).toBe('jt-val nul')
    expect(leafOf(mountPart(JsonTree, { tree: 2 })).className).toBe('jt-val num')
    expect(leafOf(mountPart(JsonTree, { tree: false })).className).toBe('jt-val bool')
  })

  it('quotes a string, cuts a long one, and keeps the whole of it in the title', () => {
    const long = 'x'.repeat(90)
    const leaf = leafOf(mountPart(JsonTree, { tree: long }))
    expect(leaf.textContent).toBe(`"${'x'.repeat(80)}…"`)
    expect(leaf.getAttribute('title')).toBe(long)
    expect(leafOf(mountPart(JsonTree, { tree: 'hi' })).textContent).toBe('"hi"')
    expect(leafOf(mountPart(JsonTree, { tree: 1 })).getAttribute('title')).toBe('')
  })
})
