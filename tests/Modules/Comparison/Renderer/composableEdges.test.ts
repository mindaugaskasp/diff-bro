import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import {
  type PreviewResize,
  mountWith,
  usePreviewResize,
  useVirtualRows
} from '../../../Characterisation/Comparison/viewerSubject'

describe('the window of a list with no box to measure', () => {
  it('follows the length of the list and shows none of it', async () => {
    const total = ref(10)
    const rows = useVirtualRows(ref(null), total, 20)
    total.value = 30
    await nextTick()
    expect(rows.value).toEqual({ start: 0, end: 30, padTop: 0, padBottom: 0 })
  })
})

describe('a preview being dragged when its component goes', () => {
  it('stops following the pointer and keeps the height it had', () => {
    localStorage.clear()
    const held: { resize?: PreviewResize } = {}
    const unmount = mountWith(() => {
      held.resize = usePreviewResize(() => 800)
    })
    held.resize?.start({ clientY: 300 })
    expect(held.resize?.isResizing.value).toBe(true)
    unmount()
    expect(held.resize?.isResizing.value).toBe(false)
    window.dispatchEvent(new MouseEvent('pointermove', { clientY: 100 }))
    expect(held.resize?.height.value).toBe(usePreviewResize(() => 800).height.value)
  })
})
