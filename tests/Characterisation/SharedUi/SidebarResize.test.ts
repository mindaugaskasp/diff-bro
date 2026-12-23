// The drag itself, without a pointer. What makes this worth a unit is the state
// BETWEEN the events: a move that arrives without a press must do nothing, and a
// release must be what writes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { storedField } from './harness'
import { SIDEBAR_MAX, SIDEBAR_MIN, SIDEBAR_W, useSidebarResize } from './subject'

const storedWidth = (): unknown => storedField('sidebar', 'width')
const pointerAt = (x: number): { clientX: number } => ({ clientX: x })
const move = (x: number): void => {
  window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: x }))
}
const release = (): void => {
  window.dispatchEvent(new window.PointerEvent('pointerup'))
}

beforeEach(() => {
  localStorage.clear()
  Reflect.set(window, 'api', {})
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('useSidebarResize', () => {
  it('starts at the designed width on a first run', () => {
    expect(useSidebarResize().width.value).toBe(SIDEBAR_W)
  })

  // The listeners go on the window, so the drag survives the pointer outrunning
  // a 4px grip that the drag itself is moving.
  it('follows the pointer for the whole drag, wherever it goes', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    expect(grip.resizing.value).toBe(true)

    move(320)
    expect(grip.width.value).toBe(SIDEBAR_W + 20)
    move(340)
    expect(grip.width.value).toBe(SIDEBAR_W + 40)

    release()
    expect(grip.resizing.value).toBe(false)
    expect(storedWidth()).toBe(SIDEBAR_W + 40)
  })

  it('stops listening once the drag is over', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    release()
    move(900)
    expect(grip.width.value).toBe(SIDEBAR_W)
  })

  it('stops at the cap however far the pointer goes', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    grip.drag(pointerAt(1600))
    expect(grip.width.value).toBe(SIDEBAR_MAX)
  })

  it('narrows 100px under the designed width and stops', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    grip.drag(pointerAt(40))
    expect(grip.width.value).toBe(SIDEBAR_MIN)
  })

  it('writes on release, not on every frame', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    grip.drag(pointerAt(330))
    expect(localStorage.getItem('diffbro.sidebar')).toBeNull()

    grip.end()
    expect(storedWidth()).toBe(SIDEBAR_W + 30)
    expect(grip.resizing.value).toBe(false)
  })

  it('comes back at the width it was left at', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    grip.drag(pointerAt(318))
    grip.end()

    expect(useSidebarResize().width.value).toBe(SIDEBAR_W + 18)
  })

  it('ignores a release that no press started', () => {
    useSidebarResize().end()
    expect(localStorage.getItem('diffbro.sidebar')).toBeNull()
  })

  it('ignores moves that arrive without a press', () => {
    const grip = useSidebarResize()
    move(900)
    expect(grip.width.value).toBe(SIDEBAR_W)
  })

  it('starts a second drag from where the first one left it', () => {
    const grip = useSidebarResize()
    grip.start(pointerAt(300))
    move(320)
    release()
    grip.start(pointerAt(500))
    move(510)
    expect(grip.width.value).toBe(SIDEBAR_W + 30)
    release()
  })

  it('clamps a width a hand-edited file left too wide', () => {
    localStorage.setItem('diffbro.sidebar', JSON.stringify({ width: 9000 }))
    expect(useSidebarResize().width.value).toBe(SIDEBAR_MAX)
  })
})

// The grip is pinned to the sidebar's edge and overlays the rows, which are
// draggable. Letting the pointerdown through starts a native HTML5 drag whose
// pointercancel kills the resize partway.
describe('useSidebarResize — the grip wins over a row drag', () => {
  it('suppresses the native drag the pointerdown would otherwise begin', () => {
    const { start, end } = useSidebarResize()
    const preventDefault = vi.fn()
    start({ clientX: 0, preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    end()
  })
})
