import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useVirtualRows } from '../../../Characterisation/Comparison/viewerSubject'

interface Box {
  scrollTop: number
  clientHeight: number
  listeners: number
  addEventListener: () => void
  removeEventListener: () => void
}

function boxOf(): Box {
  const box: Box = {
    scrollTop: 0,
    clientHeight: 360,
    listeners: 0,
    addEventListener: (): void => {
      box.listeners += 1
    },
    removeEventListener: (): void => {
      box.listeners -= 1
    }
  }
  return box
}

// The legacy window took its listener off the box it had just been given,
// so the one it left kept it.
describe('the window of a long list, when its box is swapped', () => {
  it('lets go of the box it had, and listens to the new one once', async () => {
    const [first, second] = [boxOf(), boxOf()]
    const element = ref<Box | null>(first)
    useVirtualRows(element, 1000, 20)
    await nextTick()
    element.value = second
    await nextTick()
    expect([first.listeners, second.listeners]).toEqual([0, 1])
    element.value = null
    await nextTick()
    expect(second.listeners).toBe(0)
  })
})
