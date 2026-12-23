import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type VNode, defineComponent, h } from 'vue'
import TagTree from '../../../../src/App/RendererProcess/Sidebar/TagTree.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { clearLayout, laidOutBox } from '../../../Shared/Ui/Row/laidOutBox'

interface Listed {
  readonly id: string
  readonly tags?: readonly string[]
  readonly ['favorite']?: boolean
}

type Mounted = ReturnType<typeof mountComponent>

const rowOf = (scope: Readonly<Record<string, unknown>>): VNode => {
  const listed: unknown = scope['item']
  const id: unknown = typeof listed === 'object' && listed !== null ? Reflect.get(listed, 'id') : ''
  return h('li', { class: 'listed-row', 'data-section': scope['section'] }, String(id))
}

// The tree is generic over its entries; a plain host gives the harness a component to mount.
const listedTree = defineComponent({
  inheritAttrs: false,
  emits: ['manage'],
  setup(_props, { attrs, emit }) {
    return (): VNode =>
      h(
        TagTree,
        {
          items: [],
          panel: 'snippets',
          ...attrs,
          onManage: (managing: unknown): void => {
            emit('manage', managing)
          }
        },
        { row: rowOf }
      )
  }
})

function tree(props: Readonly<Record<string, unknown>>): Mounted {
  return mountComponent(listedTree, props)
}

// The page stands in for the sidebar's box: it scrolls, and the tree is inside it.
function mountScrolled(props: Readonly<Record<string, unknown>>): Mounted {
  document.body.style.overflowY = 'auto'
  return mountComponent(listedTree, props)
}

const LIBRARY_SIZE = 1000
const VIEWPORT_PX = 600
// What 600px of 42px rows shows, with the overscan above and below.
const ROWS_IN_VIEW = 40

const labels = (mounted: Mounted): string[] =>
  mounted.findAll('.ts-label').map((label) => label.textContent)
const rowsIn = (mounted: Mounted, section: string): string[] =>
  mounted.findAll(`.listed-row[data-section="${section}"]`).map((row) => row.textContent)
const dotOf = (mounted: Mounted, path: string): string | undefined =>
  mounted.root.querySelector<HTMLElement>(`[data-path="${path}"] .ts-dot`)?.style.background

const ITEMS: readonly Listed[] = [
  { id: 'starred', tags: ['work'], favorite: true },
  { id: 'tagged', tags: ['work/api'] },
  { id: 'general', tags: ['work'] },
  { id: 'plain', tags: [] },
  { id: 'bare' }
]

beforeEach(() => {
  localStorage.clear()
})

describe('TagTree sections', () => {
  it('lists Pinned, each tag, then Untagged, rows through the slot', () => {
    const mounted = tree({ items: ITEMS })
    expect(labels(mounted)).toEqual(['Pinned', 'work', 'api', 'Untagged'])
    expect(rowsIn(mounted, '★')).toEqual(['starred'])
    expect(rowsIn(mounted, 'work/api')).toEqual(['tagged'])
    expect(rowsIn(mounted, '∅')).toEqual(['plain', 'bare'])
    expect(mounted.root.querySelectorAll('[data-path="★"] svg')).toHaveLength(2)
    expect(mounted.root.querySelectorAll('[data-path="work"] svg')).toHaveLength(1)
  })

  it('leaves out Pinned and Untagged when nothing belongs there', () => {
    const mounted = tree({ items: [{ id: 'tagged', tags: ['ops'] }] })
    expect(labels(mounted)).toEqual(['ops'])
  })

  it('shows only the scoped branch', () => {
    const mounted = tree({ items: [...ITEMS, { id: 'other', tags: ['home'] }], scope: 'home' })
    expect(labels(mounted)).toEqual(['Pinned', 'home'])
  })

  it('places an entry by the tags the panel names', () => {
    const mounted = tree({ items: [{ id: 'tagged', tags: ['ops'] }], tagsOf: () => ['infra'] })
    expect(labels(mounted)).toEqual(['infra'])
  })

  it('nests an entry once under all its tags when the setting says so', async () => {
    const mounted = tree({ items: [{ id: 'both', tags: ['ops', 'api'] }] })
    useSettingsStore().nestMultiTag = true
    await mounted.settle()
    expect(labels(mounted)).toEqual(['api / ops'])
    expect(rowsIn(mounted, 'api/ops')).toEqual(['both'])
  })
})

describe('TagTree colours', () => {
  it('draws no dot when no tag has a colour', () => {
    const mounted = tree({ items: ITEMS })
    expect(mounted.findAll('.ts-dot')).toEqual([])
  })

  it('colours a branch by its top tag, else the first tag under it with one', () => {
    const colors: Readonly<Record<string, string>> = { ops: '#ff0000', 'work/api': '#00ff00' }
    const mounted = tree({
      items: [
        { id: 'one', tags: ['work/api'] },
        { id: 'two', tags: ['ops'] },
        { id: 'three', tags: ['misc/deep'] }
      ],
      colorOf: (path: string) => colors[path] ?? null
    })
    expect(dotOf(mounted, 'ops')).toBe('rgb(255, 0, 0)')
    expect(dotOf(mounted, 'work/api')).toBe('rgb(0, 255, 0)')
    expect(dotOf(mounted, 'misc/deep')).toBeUndefined()
  })

  it('keeps the parent’s colour on a folded header', () => {
    const colors: Readonly<Record<string, string>> = {
      analytics: '#0000ff',
      'analytics/db': '#00ff00'
    }
    const mounted = tree({
      items: [{ id: 'query', tags: ['analytics/db'] }],
      colorOf: (path: string) => colors[path] ?? null
    })
    expect(labels(mounted)).toEqual(['analytics / db'])
    expect(dotOf(mounted, 'analytics/db')).toBe('rgb(0, 0, 255)')
  })
})

describe('TagTree managing', () => {
  it('asks to manage a tag pressed with the context menu', () => {
    const mounted = tree({ items: ITEMS })
    const head = mounted.find('[data-path="work"]')
    head.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    mounted.find('[data-path="★"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    mounted.find('[data-path="∅"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    expect(mounted.emissions('manage')).toEqual([
      [{ path: 'work', anchor: { left: 0, top: 0, bottom: 0 } }]
    ])
  })

  it('opens every section while searching', async () => {
    const mounted = tree({ items: ITEMS })
    mounted.find('[data-path="work"]').click()
    await mounted.settle()
    expect(rowsIn(mounted, 'work/api')).toEqual([])
    await mounted.setProps({ isSearching: true })
    expect(rowsIn(mounted, 'work/api')).toEqual(['tagged'])
  })
})

const library = (tagOf: (place: number) => string[]): Listed[] =>
  Array.from({ length: LIBRARY_SIZE }, (_entry, place) => ({
    id: `entry-${String(place)}`,
    tags: tagOf(place)
  }))

describe('TagTree windowing', () => {
  afterEach(() => {
    document.body.style.overflowY = ''
    clearLayout()
  })

  it('draws only the rows in view of a section of a thousand', async () => {
    laidOutBox('body', VIEWPORT_PX)
    const mounted = mountScrolled({ items: library(() => []) })
    await mounted.settle()
    const drawn = mounted.findAll('.listed-row')
    expect(drawn.length).toBeGreaterThan(0)
    expect(drawn.length).toBeLessThanOrEqual(ROWS_IN_VIEW)
    expect(drawn[0]?.textContent).toBe('entry-0')
  })

  it('draws a bounded number when a search opens every section of a thousand rows', async () => {
    laidOutBox('body', VIEWPORT_PX)
    const mounted = mountScrolled({
      items: library((place) => [`tag-${String(place % 50)}`])
    })
    await mounted.settle()
    await mounted.setProps({ isSearching: true })
    await mounted.settle()
    expect(mounted.findAll('.ts-head')).toHaveLength(50)
    expect(mounted.findAll('.listed-row').length).toBeGreaterThan(0)
    expect(mounted.findAll('.listed-row').length).toBeLessThanOrEqual(ROWS_IN_VIEW)
  })

  it('follows the scroll, and stands in for the rows it leaves out', async () => {
    const box = laidOutBox('body', VIEWPORT_PX)
    const mounted = mountScrolled({ items: library(() => []) })
    await mounted.settle()
    await box.scrollTo(21_000)
    await mounted.settle()
    const drawn = mounted.findAll('.listed-row').map((row) => row.textContent)
    expect(drawn.length).toBeLessThanOrEqual(ROWS_IN_VIEW)
    expect(drawn).toContain('entry-500')
    expect(drawn).not.toContain('entry-0')
    const gaps = mounted.findAll('.ts-gap').map((gap) => Number.parseFloat(gap.style.height))
    expect(gaps).toHaveLength(2)
    expect(gaps.reduce((sum, gap) => sum + gap, 0)).toBe((LIBRARY_SIZE - drawn.length) * 42)
  })

  it('keeps the row it is told to, wherever the list is scrolled', async () => {
    laidOutBox('body', VIEWPORT_PX)
    const mounted = mountScrolled({
      items: library(() => []),
      kept: 'entry-900'
    })
    await mounted.settle()
    const drawn = mounted.findAll('.listed-row').map((row) => row.textContent)
    expect(drawn.at(-1)).toBe('entry-900')
    expect(drawn.length).toBeLessThanOrEqual(ROWS_IN_VIEW + 1)
  })
})
