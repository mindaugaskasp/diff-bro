import { describe, expect, it } from 'vitest'
import type { XmlNode } from '../../../../../src/Modules/TextTools/Domain/Xml/XmlNode'
import XmlTree from '../../../../../src/Modules/TextTools/Renderer/Xml/XmlTree.vue'
import { type Panel, mountPart, textOf } from '../ToolPanel/toolPanel'

const leaf = (name: string, text = ''): XmlNode => ({ name, attrs: [], children: [], text })

const DEEP: XmlNode = {
  name: 'a',
  attrs: [['id', '1']],
  children: [
    { name: 'b', attrs: [], children: [{ ...leaf('c'), children: [leaf('d')] }], text: '' }
  ],
  text: ''
}

const rowsOf = (tree: Panel): string[] => tree.findAll('.xt-row').map((row) => textOf(row))

describe('XmlTree', () => {
  it('opens the first two levels, with attributes, and counts what a closed one holds', () => {
    const tree = mountPart(XmlTree, { node: DEEP })
    expect(rowsOf(tree)).toEqual(['<aid="1">', '<b>', '<c>1'])
    const pads = tree.findAll('.xt-row').map((row) => row.style.paddingLeft)
    expect(pads).toEqual(['8px', '22px', '36px'])
  })

  it('folds and unfolds an element with children when its row is clicked', async () => {
    const tree = mountPart(XmlTree, { node: DEEP })
    tree.find('.xt-row.clickable').click()
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['<aid="1">1'])
    tree.find('.xt-row').click()
    await tree.settle()
    expect(rowsOf(tree)).toHaveLength(3)
  })

  it('folds from the keyboard: its row is a button that says whether it is open', async () => {
    const tree = mountPart(XmlTree, { node: DEEP })
    const row = tree.find('.xt-row')
    expect([row.getAttribute('role'), row.tabIndex, row.getAttribute('aria-expanded')]).toEqual([
      'button',
      0,
      'true'
    ])
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['<aid="1">1'])
    expect(row.getAttribute('aria-expanded')).toBe('false')
    const childless = mountPart(XmlTree, { node: leaf('name', 'Ada') }).root.querySelector(
      '.xt-row'
    )
    expect(childless?.hasAttribute('role')).toBe(false)
  })

  it('shows the text of an element with none, and does nothing on its click', async () => {
    const tree = mountPart(XmlTree, { node: leaf('name', 'Ada') })
    const row = tree.find('.xt-row')
    expect(row.classList.contains('clickable')).toBe(false)
    row.click()
    await tree.settle()
    expect(rowsOf(tree)).toEqual(['<name>Ada'])
    expect(mountPart(XmlTree, { node: leaf('empty') }).root.querySelector('.xt-text')).toBeNull()
  })
})
