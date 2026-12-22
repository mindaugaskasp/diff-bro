import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import RowMeta from '../../../../../src/Modules/Snippets/Renderer/Row/RowMeta.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { openTagWorld } from '../Tag/tagWorld'
import { layoutOf } from './layoutOf'

const KNOWN = { work: { color: '#e9687e', rank: 1 } }

const texts = (elements: readonly HTMLElement[]): string[] =>
  elements.map((element) => element.textContent.trim())

afterEach(() => {
  vi.restoreAllMocks()
})

describe('RowMeta', () => {
  it('leads with the kind word and nothing else when the row has no blanks or tags', () => {
    const { store, pinia } = openTagWorld()
    const meta = mountComponent(RowMeta, { store, kindKey: 'snippetRow.diagram' }, { pinia })
    expect(meta.find('.row-kind').textContent).toBe('Diagram')
    expect(meta.findAll('.varchip, .tag-word, .tw-more')).toEqual([])
  })

  it('says one more fact after the kind, in the same words', () => {
    const { store, pinia } = openTagWorld()
    const props = { store, kindKey: 'snippetRow.diagram', note: '19h left' }
    const meta = mountComponent(RowMeta, props, { pinia })
    expect(meta.find('.row-kind').textContent).toBe('Diagram · 19h left')
  })

  it('puts whatever the row adds right after the kind word', () => {
    const { store, pinia } = openTagWorld()
    const meta = mountComponent(
      RowMeta,
      { store, kindKey: 'snippetRow.diagram' },
      { pinia, slots: { default: () => h('em', 'received') } }
    )
    expect(meta.find('.row-kind + em').textContent).toBe('received')
  })

  it('counts the blanks to fill, and names them in the tip', () => {
    const { store, pinia } = openTagWorld()
    const props = { store, kindKey: 'snippetRow.diagram', vars: ['name', 'date'] }
    const chip = mountComponent(RowMeta, props, { pinia }).find('.varchip')
    expect(chip.textContent.trim()).toBe('2')
    expect(chip.dataset['tip']).toBe("2 placeholders you're asked to fill when copying: name, date")
  })

  it('shows three tags in their colours, then how many more there are', () => {
    const { store, pinia } = openTagWorld({ tags: KNOWN })
    const tags = ['work', 'home', 'draft', 'old', 'misc']
    const meta = mountComponent(RowMeta, { store, kindKey: 'snippetRow.diagram', tags }, { pinia })
    const words = meta.findAll('.tag-word')
    expect(texts(words)).toEqual(['work', 'home', 'draft'])
    expect(words.map((word) => word.style.getPropertyValue('--tc'))).toEqual(['#e9687e', '', ''])
    expect(meta.find('.tw-more').textContent).toBe('+2')
  })

  it('shows no count while every tag fits', () => {
    const { store, pinia } = openTagWorld()
    const tags = ['work', 'home', 'draft']
    const meta = mountComponent(RowMeta, { store, kindKey: 'snippetRow.diagram', tags }, { pinia })
    expect(meta.findAll('.tag-word')).toHaveLength(3)
    expect(meta.findAll('.tw-more')).toEqual([])
  })

  it('drops a tag that would be cut, and counts it', async () => {
    layoutOf({
      available: 100,
      boxes: { '.tag-word': { left: 40, width: 30 }, '.tw-size': { left: 0, width: 14 } }
    })
    const { store, pinia } = openTagWorld()
    const tags = ['work', 'home', 'draft', 'old', 'misc']
    const meta = mountComponent(RowMeta, { store, kindKey: 'snippetRow.diagram', tags }, { pinia })
    await meta.settle()
    expect(texts(meta.findAll('.tag-word'))).toEqual(['work'])
    expect(meta.find('.tw-more').textContent).toBe('+4')
    expect(meta.find('.tw-size').dataset['more']).toBe('+5')
    expect(meta.root.textContent).not.toContain('+5')
  })

  it('fits its tags again when the words before them change', async () => {
    const { store, pinia } = openTagWorld()
    const props = { store, kindKey: 'snippetRow.diagram', tags: ['work', 'home'] }
    const meta = mountComponent(RowMeta, props, { pinia })
    layoutOf({
      available: 100,
      boxes: { '.tag-word': { left: 50, width: 30 }, '.tw-size': { left: 0, width: 14 } }
    })
    await meta.setProps({ note: '19h left' })
    await meta.settle()
    expect(texts(meta.findAll('.tag-word'))).toEqual(['work'])
    expect(meta.find('.tw-more').textContent).toBe('+1')
  })

  it('fits its tags again when what the row adds changes', async () => {
    const { store, pinia } = openTagWorld()
    const props = { store, kindKey: 'snippetRow.diagram', tags: ['work', 'home'], added: 'Ana' }
    const meta = mountComponent(RowMeta, props, { pinia })
    layoutOf({
      available: 100,
      boxes: { '.tag-word': { left: 90, width: 30 }, '.tw-size': { left: 0, width: 14 } }
    })
    await meta.setProps({ added: 'Anastasia of the long name' })
    await meta.settle()
    expect(meta.findAll('.tag-word')).toEqual([])
    expect(meta.find('.tw-more').textContent).toBe('+2')
  })
})
