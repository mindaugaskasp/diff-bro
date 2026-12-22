import { describe, expect, it } from 'vitest'
import { type Component, type VNode, h, nextTick, reactive, ref, shallowRef } from 'vue'
import * as tagSectionModule from '../../../../src/Shared/Ui/Sidebar/TagSection.vue'
import type { TagNode } from '../../../../src/Shared/Ui/Sidebar/TagNode'
import type { RowViewport } from '../../../../src/Shared/Ui/Row/RowViewport'
import { type MountOptions, mountComponent } from '../mountComponent'
import type { TagEntry } from '../../../../src/Shared/Ui/Sidebar/TagEntry'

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

interface Edges {
  readonly left: number
  readonly top: number
  readonly bottom: number
}

function placeAt(element: HTMLElement, { left, top, bottom }: Edges): void {
  Object.assign(element, {
    ['getBoundingClientRect']: (): DOMRect => new DOMRect(left, top, 0, bottom - top)
  })
}

const unmeasuredViewport = (): RowViewport => ({
  frame: shallowRef(null),
  rowHeight: ref(0),
  width: ref(0)
})

function mountSection(
  props: Readonly<Record<string, unknown>>,
  options: MountOptions = {}
): ReturnType<typeof mountComponent> {
  return mountComponent(TAG_SECTION, { viewport: unmeasuredViewport(), ...props }, options)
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
    const mounted = mountSection({ node: TREE, sections: sectionsOf() })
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
    const mounted = mountSection(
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
    const mounted = mountSection({ node: parentOnly, sections: sectionsOf('work') })
    expect(mounted.findAll('.ts-rows')).toEqual([])
    expect(mounted.findAll('.ts-children')).toHaveLength(1)
  })

  it('opens and closes on a click', async () => {
    const sections = sectionsOf()
    const mounted = mountSection({ node: NESTED, sections }, { slots: { row: rowSlot } })
    mounted.find('button.ts-head').click()
    await nextTick()
    expect(sections.toggled).toEqual(['work/api'])
    expect(rowsOf(mounted.root)).toEqual(['deep@work/api'])
    expect(mounted.findAll('.ts-children')).toEqual([])
  })

  it('asks to manage a tag on a right click, from a nested one too, under its header', () => {
    const mounted = mountSection({ node: TREE, sections: sectionsOf('work') })
    placeAt(mounted.find('button.ts-head'), { left: 0, top: 100, bottom: 126 })
    placeAt(mounted.find('.ts-label'), { left: 14, top: 106, bottom: 120 })
    for (const head of mounted.findAll('button.ts-head')) {
      head.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    }
    expect(mounted.emissions('manage')).toEqual([
      [{ path: 'work', anchor: { left: 14, top: 100, bottom: 126 } }],
      [{ path: 'work/api', anchor: { left: 0, top: 0, bottom: 0 } }]
    ])
  })

  it('offers the same from a button on the header, opened under that button', () => {
    const mounted = mountSection({ node: NESTED, sections: sectionsOf() })
    const more = mounted.find('button.ts-more')
    expect([more.className, more.getAttribute('aria-label'), more.dataset['tip']]).toEqual([
      'row-btn ts-more',
      'Manage tag',
      'Manage tag'
    ])
    placeAt(mounted.find('button.ts-head'), { left: 0, top: 100, bottom: 126 })
    placeAt(more, { left: 250, top: 103, bottom: 123 })
    more.click()
    expect(mounted.emissions('manage')).toEqual([
      [{ path: 'work/api', anchor: { left: 250, top: 100, bottom: 126 } }]
    ])
    expect(mounted.find('button.ts-head').getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps the button’s room on every header, so a count sits in one column', () => {
    const plain = mountSection({ node: NESTED, sections: sectionsOf() })
    const starred = mountSection({
      node: NESTED,
      sections: sectionsOf(),
      isStarred: true
    })
    for (const mounted of [plain, starred])
      expect(mounted.root.querySelectorAll('.ts-head > .ts-more-room')).toHaveLength(1)
  })

  it('marks the starred section with a star, and offers it no managing', () => {
    const mounted = mountSection({
      node: NESTED,
      sections: sectionsOf(),
      isStarred: true,
      inherited: '#f00'
    })
    const press = new MouseEvent('contextmenu', { cancelable: true })
    mounted.find('button.ts-head').dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    expect(mounted.root.querySelectorAll('.ts-star')).toHaveLength(1)
    expect(mounted.findAll('.ts-dot, .ts-more')).toEqual([])
    expect(mounted.emissions('manage')).toEqual([])
  })

  it('offers the untagged section no managing either', () => {
    const mounted = mountSection({
      node: NESTED,
      sections: sectionsOf(),
      isUntagged: true
    })
    mounted
      .find('button.ts-head')
      .dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    expect(mounted.findAll('.ts-more')).toEqual([])
    expect(mounted.emissions('manage')).toEqual([])
  })
})

const LONG: TagNode<TagEntry> = {
  path: 'work',
  label: 'work',
  items: Array.from({ length: 100 }, (_entry, place) => ({ id: `row-${String(place)}` })),
  count: 100
}

interface Scrolled {
  readonly mounted: ReturnType<typeof mountComponent>
  readonly scrollTo: (top: number) => Promise<void>
  readonly drawn: () => string[]
}

// Two rows of 42px show. jsdom puts the list at 0, so the box is moved up the
// page to scroll the list past it.
function mountLong(node: TagNode<TagEntry> = LONG): Scrolled {
  const frame = shallowRef<{ top: number; height: number } | null>({ top: 0, height: 84 })
  const mounted = mountSection(
    {
      node,
      sections: sectionsOf('work'),
      viewport: { frame, rowHeight: ref(42), width: ref(240) }
    },
    { slots: { row: rowSlot } }
  )
  return {
    mounted,
    scrollTo: async (top): Promise<void> => {
      frame.value = { top, height: 84 }
      await mounted.settle()
    },
    drawn: () => rowsOf(mounted.root).map((row) => row.replace('@work', ''))
  }
}

const gapsOf = (root: HTMLElement): string[] =>
  [...root.querySelectorAll<HTMLElement>('.ts-rows > .ts-gap')].map((gap) => gap.style.height)

describe('TagSection, a long list', () => {
  it('draws the rows in view and stands in for the rest with a gap', async () => {
    const { mounted, drawn } = mountLong()
    await mounted.settle()
    expect(drawn()).toEqual(Array.from({ length: 10 }, (_row, place) => `row-${String(place)}`))
    expect(gapsOf(mounted.root)).toEqual(['3780px'])
    expect(mounted.find('.ts-gap').getAttribute('aria-hidden')).toBe('true')
  })

  it('moves its rows with the scroll, a gap on each side', async () => {
    const { mounted, scrollTo, drawn } = mountLong()
    await scrollTo(2100)
    expect([drawn().at(0), drawn().at(-1)]).toEqual(['row-42', 'row-59'])
    expect(gapsOf(mounted.root)).toEqual(['1764px', '1680px'])
  })

  it('keeps a row drawn while it holds the focus, and lets it go after', async () => {
    const { mounted, scrollTo, drawn } = mountLong()
    await mounted.settle()
    const row = mounted.findAll('li.row')[3]
    row?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await scrollTo(2100)
    expect(drawn().slice(0, 2)).toEqual(['row-3', 'row-42'])
    expect(gapsOf(mounted.root)).toEqual(['126px', '1596px', '1680px'])
    expect(row?.isConnected).toBe(true)
    row?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await mounted.settle()
    expect(drawn().at(0)).toBe('row-42')
  })

  it('keeps a row drawn while it is dragged, so its drag can end', async () => {
    const { mounted, scrollTo, drawn } = mountLong()
    await mounted.settle()
    const row = mounted.findAll('li.row')[1]
    row?.dispatchEvent(new Event('dragstart', { bubbles: true }))
    await scrollTo(2100)
    expect(drawn().at(0)).toBe('row-1')
    row?.dispatchEvent(new Event('dragend', { bubbles: true }))
    await mounted.settle()
    expect(drawn().at(0)).toBe('row-42')
  })

  it('keeps the row its tree names, by id', async () => {
    const { mounted, drawn } = mountLong()
    await mounted.setProps({ kept: 'row-90' })
    await mounted.settle()
    expect(drawn().at(-1)).toBe('row-90')
  })

  it('holds nothing for a press on the list itself, on a gap or on a row with no id', async () => {
    const bare = { ...LONG, items: [{}, ...LONG.items] }
    const { mounted, scrollTo, drawn } = mountLong(bare)
    await mounted.settle()
    mounted.find('.ts-rows').dispatchEvent(new FocusEvent('focusin'))
    mounted.find('.ts-gap').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    mounted.findAll('li.row')[0]?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await scrollTo(2100)
    expect(drawn().at(0)).toBe('row-41')
    await mounted.setProps({ kept: 'row-90' })
    await mounted.settle()
    expect([drawn().at(0), drawn().at(-1)]).toEqual(['row-41', 'row-90'])
  })

  it('hands each row the width its tree measured', async () => {
    const widths: unknown[] = []
    const mounted = mountSection(
      {
        node: NESTED,
        sections: sectionsOf('work/api'),
        viewport: { frame: shallowRef(null), rowHeight: ref(0), width: ref(240) }
      },
      {
        slots: {
          row: (scope): VNode => {
            widths.push(scope['width'])
            return h('li', { class: 'row' })
          }
        }
      }
    )
    await mounted.settle()
    expect(widths).toEqual([240])
  })
})
