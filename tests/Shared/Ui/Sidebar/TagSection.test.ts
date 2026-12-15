import { describe, expect, it } from 'vitest'
import { type Component, type VNode, h, nextTick, reactive } from 'vue'
import * as tagSectionModule from '../../../../src/Shared/Ui/Sidebar/TagSection.vue'
import type { TagEntry, TagNode } from '../../../../src/Shared/Ui/Sidebar/TagNode'
import { mountComponent } from '../mountComponent'

// A generic component with a required slot is no Component to the type checker.
const isComponent = (found: unknown): found is Component =>
  typeof found === 'object' && found !== null

function tagSectionComponent(): Component {
  const found: unknown = Reflect.get(tagSectionModule, 'default')
  if (!isComponent(found)) throw new Error('TagSection is not a component')
  return found
}

const TAG_SECTION = tagSectionComponent()

const NESTED: TagNode<TagEntry> = {
  path: 'work/api',
  label: 'api',
  items: [{ id: 'deep' }],
  count: 1
}
const TREE: TagNode<TagEntry> = {
  path: 'work',
  label: 'work',
  items: [{ id: 'one' }, { id: 'two' }],
  count: 3,
  children: [NESTED]
}

function sectionsOf(...open: string[]): {
  isOpen: (path: string) => boolean
  toggle: (path: string) => void
  toggled: string[]
} {
  const openPaths = reactive(new Set(open))
  const toggled: string[] = []
  return {
    isOpen: (path) => openPaths.has(path),
    toggle: (path): void => {
      toggled.push(path)
      if (!openPaths.delete(path)) openPaths.add(path)
    },
    toggled
  }
}

const rowSlot = (scope: Readonly<Record<string, unknown>>): VNode =>
  h(
    'li',
    { class: 'row' },
    `${String(Reflect.get(Object(scope['item']), 'id'))}@${String(scope['section'])}`
  )

const rowsOf = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('li.row')].map((row) => row.textContent)

describe('TagSection', () => {
  it('shows a closed head with its label and count, and none of its rows', () => {
    const mounted = mountComponent(TAG_SECTION, { node: TREE, sections: sectionsOf() })
    const head = mounted.find('button.ts-head')
    expect(head.getAttribute('aria-expanded')).toBe('false')
    expect(head.dataset['path']).toBe('work')
    expect(mounted.find('.ts-label').textContent).toBe('work')
    expect(mounted.find('.ts-count').textContent).toBe('3')
    expect(head.style.getPropertyValue('--depth')).toBe('0')
    expect(mounted.findAll('.ts-dot, .ts-star')).toEqual([])
    expect(rowsOf(mounted.root)).toEqual([])
  })

  it('lists its rows and its open children through the parent’s row slot', () => {
    const mounted = mountComponent(
      TAG_SECTION,
      { node: TREE, sections: sectionsOf('work', 'work/api'), inherited: '#f00' },
      { slots: { row: rowSlot } }
    )
    expect(rowsOf(mounted.root)).toEqual(['one@work', 'two@work', 'deep@work/api'])
    expect(mounted.findAll('.ts-dot')).toHaveLength(2)
    const nestedHead = mounted.find('.ts-children button.ts-head')
    expect(nestedHead.style.getPropertyValue('--depth')).toBe('1')
  })

  it('draws no row list for a tag that only holds others', () => {
    const parentOnly = { ...TREE, items: [] }
    const mounted = mountComponent(TAG_SECTION, { node: parentOnly, sections: sectionsOf('work') })
    expect(mounted.findAll('.ts-rows')).toEqual([])
    expect(mounted.findAll('.ts-children')).toHaveLength(1)
  })

  it('opens and closes on a click', async () => {
    const sections = sectionsOf()
    const mounted = mountComponent(
      TAG_SECTION,
      { node: NESTED, sections },
      { slots: { row: rowSlot } }
    )
    mounted.find('button.ts-head').click()
    await nextTick()
    expect(sections.toggled).toEqual(['work/api'])
    expect(rowsOf(mounted.root)).toEqual(['deep@work/api'])
    expect(mounted.findAll('.ts-children')).toEqual([])
  })

  it('asks to manage a tag on a right click, from a nested one too', () => {
    const mounted = mountComponent(TAG_SECTION, { node: TREE, sections: sectionsOf('work') })
    for (const head of mounted.findAll('button.ts-head')) {
      head.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    }
    expect(mounted.emissions('manage')).toEqual([['work'], ['work/api']])
  })

  it('marks the starred section with a star, and offers it no managing', () => {
    const mounted = mountComponent(TAG_SECTION, {
      node: NESTED,
      sections: sectionsOf(),
      isStarred: true,
      inherited: '#f00'
    })
    const press = new MouseEvent('contextmenu', { cancelable: true })
    mounted.find('button.ts-head').dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    expect(mounted.root.querySelectorAll('.ts-star')).toHaveLength(1)
    expect(mounted.findAll('.ts-dot')).toEqual([])
    expect(mounted.emissions('manage')).toEqual([])
  })
})
