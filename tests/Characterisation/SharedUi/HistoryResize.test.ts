import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { storedField } from './harness'
import { HISTORY_WIDTH, useHistoryResize } from './subject'

const storedWidth = (): unknown => storedField('historyPanel', 'width')
const move = (x: number): void => {
  window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: x }))
}
const space = (): number => 1200

beforeEach(() => {
  localStorage.clear()
  Reflect.set(window, 'api', {})
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('useHistoryResize', () => {
  it('starts at the designed width', () => {
    expect(useHistoryResize(space).width.value).toBe(HISTORY_WIDTH)
  })

  // The grip is on the LEFT edge, so dragging left widens the panel.
  it('widens as the grip moves left and narrows as it moves right', () => {
    const grip = useHistoryResize(space)
    grip.start({ clientX: 800 })
    move(760)
    expect(grip.width.value).toBe(HISTORY_WIDTH + 40)
    move(840)
    expect(grip.width.value).toBe(HISTORY_WIDTH - 40)
    grip.end()
  })

  it('stops at 60% of the space it lives in', () => {
    const grip = useHistoryResize(space)
    grip.start({ clientX: 800 })
    move(0)
    expect(grip.width.value).toBe(720)
    grip.end()
  })

  it('writes the width on release, not per move', () => {
    const grip = useHistoryResize(space)
    grip.start({ clientX: 800 })
    move(700)
    expect(storedWidth()).toBeUndefined()
    window.dispatchEvent(new window.PointerEvent('pointerup'))
    expect(storedWidth()).toBe(HISTORY_WIDTH + 100)
  })

  it('a reset puts the designed width back and remembers that', () => {
    const grip = useHistoryResize(space)
    grip.start({ clientX: 800 })
    move(700)
    grip.end()
    grip.reset()
    expect(grip.width.value).toBe(HISTORY_WIDTH)
    expect(storedWidth()).toBe(HISTORY_WIDTH)
  })

  it('ignores moves that arrive without a press', () => {
    const grip = useHistoryResize(space)
    move(100)
    expect(grip.width.value).toBe(HISTORY_WIDTH)
  })

  it('comes back at the width it was left at', () => {
    const grip = useHistoryResize(space)
    grip.start({ clientX: 800 })
    move(750)
    grip.end()
    expect(useHistoryResize(space).width.value).toBe(HISTORY_WIDTH + 50)
  })

  it('ignores a release that no press started', () => {
    useHistoryResize(space).end()
    expect(localStorage.getItem('diffbro.historyPanel')).toBeNull()
  })

  it('suppresses the native drag the pointerdown would otherwise begin', () => {
    const grip = useHistoryResize(space)
    const preventDefault = vi.fn()
    grip.start({ clientX: 0, preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    grip.end()
  })
})
