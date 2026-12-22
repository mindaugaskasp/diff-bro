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
      'changed',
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
})
