import { describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import { useSectionRows } from '../../../../src/Shared/Ui/Row/useSectionRows'

const ITEMS = Array.from({ length: 50 }, (_entry, place) => ({ id: `row-${String(place)}` }))

describe('the rows of a list that is not drawn', () => {
  it('are one gap while nothing is measured, and hold no row for an event', () => {
    const { lines, holding } = useSectionRows({
      rows: ref(null),
      items: () => ITEMS,
      viewport: { frame: shallowRef({ top: 0, height: 84 }), rowHeight: ref(42), width: ref(0) },
      kept: () => undefined
    })
    holding.focusin(new Event('focusin'))
    holding.dragstart(new Event('dragstart'))
    expect(lines.value).toEqual([{ gap: 2100, from: 0 }])
  })

  it('are every row where the box was never measured and a row has no height', () => {
    const { lines } = useSectionRows({
      rows: ref(null),
      items: () => ITEMS,
      viewport: { frame: shallowRef(null), rowHeight: ref(0), width: ref(0) },
      kept: () => null
    })
    expect(lines.value).toHaveLength(50)
  })
})
