import { describe, expect, it } from 'vitest'
import { type VNode, h } from 'vue'
import StructureDiffViewer from '../../../../../src/Modules/Comparison/Renderer/Components/StructureDiffViewer.vue'
import { fileAt } from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Desk, openDesk } from './viewerDesk'

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

function deskWith(left: string, right: string): Desk {
  const opened = openDesk()
  opened.store.receive('left', fileAt('a.json', left))
  opened.store.receive('right', fileAt('b.json', right))
  return opened
}

const keys = (count: number): string =>
  JSON.stringify(
    Object.fromEntries(
      Array.from({ length: count }, (_unused, place) => [`k${String(place)}`, place])
    )
  )

const ORIGIN = { slots: { origin: (): VNode => h('i', { class: 'origin' }, 'from Ana') } }

describe('StructureDiffViewer', () => {
  it('seats what the shell says of where the diff came from in its band, ahead of the band’s end', () => {
    const { desk } = deskWith('{"a":1}', '{"a":2}')
    const viewer = mountComponent(StructureDiffViewer, { desk }, ORIGIN)
    expect(viewer.find('.status-band > .origin').nextElementSibling?.className).toContain(
      'band-end'
    )
  })

  it('says documents holding the same data are identical', () => {
    const { desk } = deskWith('{"a":1}', '{ "a": 1 }')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    expect(textOf(viewer.find('.identical-row'))).toBe(
      'No differences — the two documents hold the same data'
    )
  })

  it('marks each key added, removed or changed, with its values and a change of type', () => {
    const { desk, captured } = deskWith('{"a":1,"b":2,"c":3}', '{"a":"1","c":3,"d":4}')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    expect(captured).toHaveLength(1)
    const rows = viewer.findAll('.sd-row')
    expect(rows.map((row) => row.className.replace('sd-row ', ''))).toEqual([
      'changed current',
      'removed',
      'added'
    ])
    expect(textOf(rows[0] ?? viewer.root)).toBe('~a1→"1"number → string')
    expect(textOf(viewer.find('.status-band'))).toMatch(/^Keys 1 added · 1 changed · 1 removed/)
  })

  it('shows the unchanged keys when asked', async () => {
    const { desk, store } = deskWith('{"a":1,"b":2}', '{"a":1,"b":3}')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    expect(viewer.findAll('.sd-row')).toHaveLength(1)
    viewer.find('.sd-all input').click()
    await viewer.settle()
    expect(store.structureShowAll).toBe(true)
    expect(viewer.findAll('.sd-row.same')).toHaveLength(1)
  })

  it('says a pair that no longer parses can no longer be read as its format', () => {
    const { desk } = deskWith('{"a":', '{"a":1}')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    expect(textOf(viewer.find('.sd-empty'))).toMatch(/^This comparison can no longer be read as /)
  })

  it('says only the first rows of a tree too long to draw are shown', () => {
    const { desk } = deskWith('{}', keys(200_001))
    const viewer = mountComponent(StructureDiffViewer, { desk })
    expect(textOf(viewer.find('.capped'))).toBe('first 200000 rows shown')
  })

  it('stands on the first change, and steps through them by the arrows, coming round', async () => {
    const { desk } = deskWith('{"a":1,"b":2,"c":3}', '{"a":"1","c":3,"d":4}')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    const current = (): string[] =>
      viewer.findAll('.sd-row.current').map((row) => textOf(row.querySelector('.sd-key') ?? row))
    expect([textOf(viewer.find('.change-place')), current()]).toEqual(['Change 1 of 3', ['a']])
    expect(viewer.find('.sd-row.current').getAttribute('aria-current')).toBe('true')
    viewer.find('button[aria-label="Next change (F7)"]').click()
    await viewer.settle()
    expect([textOf(viewer.find('.change-place')), current()]).toEqual(['Change 2 of 3', ['b']])
    viewer.find('button[aria-label="Previous change (Shift+F7)"]').click()
    viewer.find('button[aria-label="Previous change (Shift+F7)"]').click()
    await viewer.settle()
    expect([textOf(viewer.find('.change-place')), current()]).toEqual(['Change 3 of 3', ['d']])
    expect(viewer.findAll('.sd-row:not(.current)')[0]?.getAttribute('aria-current')).toBeNull()
  })

  it('steps when a command asks, and scrolls to a change far down the list', async () => {
    const { desk, store } = deskWith(keys(400), keys(400).replace('"k399":399', '"k399":0'))
    store.showAllStructure(true)
    const viewer = mountComponent(StructureDiffViewer, { desk })
    const box = viewer.find('.sd-rows')
    expect(box.scrollTop).toBe(0)
    store.stepChange(1)
    await viewer.settle()
    expect(textOf(viewer.find('.change-place'))).toBe('Change 1 of 1')
    expect(box.scrollTop).toBeGreaterThan(7000)
  })

  it('keeps its change when the unchanged rows are shown around it', async () => {
    const { desk, store } = deskWith('{"a":1,"b":2,"c":3}', '{"a":1,"b":5,"c":6}')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    store.stepChange(1)
    await viewer.settle()
    store.showAllStructure(true)
    await viewer.settle()
    expect(textOf(viewer.find('.change-place'))).toBe('Change 2 of 2')
    expect(textOf(viewer.find('.sd-row.current .sd-key'))).toBe('c')
  })

  it('shows no arrows for documents that hold the same data', () => {
    const { desk } = deskWith('{"a":1}', '{ "a": 1 }')
    const viewer = mountComponent(StructureDiffViewer, { desk })
    expect(viewer.root.querySelector('.change-steps')).toBeNull()
  })
})
