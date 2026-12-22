import { beforeEach, describe, expect, it } from 'vitest'
import { type VNode, defineComponent, h } from 'vue'
import TagTree from '../../../../src/App/RendererProcess/Sidebar/TagTree.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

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
  it('lists Favorites, each tag, then Untagged, rows through the slot', () => {
    const mounted = tree({ items: ITEMS })
    expect(labels(mounted)).toEqual(['Favorites', 'work', 'api', 'Untagged'])
    expect(rowsIn(mounted, '★')).toEqual(['starred'])
    expect(rowsIn(mounted, 'work/api')).toEqual(['tagged'])
    expect(rowsIn(mounted, '∅')).toEqual(['plain', 'bare'])
    expect(mounted.root.querySelectorAll('[data-path="★"] svg')).toHaveLength(2)
    expect(mounted.root.querySelectorAll('[data-path="work"] svg')).toHaveLength(1)
  })

  it('leaves out Favorites and Untagged when nothing belongs there', () => {
    const mounted = tree({ items: [{ id: 'tagged', tags: ['ops'] }] })
    expect(labels(mounted)).toEqual(['ops'])
  })

  it('shows only the scoped branch', () => {
    const mounted = tree({ items: [...ITEMS, { id: 'other', tags: ['home'] }], scope: 'home' })
    expect(labels(mounted)).toEqual(['Favorites', 'home'])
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
