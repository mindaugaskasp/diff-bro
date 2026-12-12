import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useResizable } from './viewerSubject'

const MIN = { min: { width: 200, height: 150 } }

const pointer = (clientX: number, clientY: number): object => ({
  clientX,
  clientY,
  preventDefault: vi.fn(),
  stopPropagation: vi.fn()
})

const movePointer = (clientX: number, clientY: number): void => {
  window.dispatchEvent(new window.PointerEvent('pointermove', { clientX, clientY }))
}

const rectOf = (panel: ReturnType<typeof useResizable>): number[] => [
  panel.rect.left,
  panel.rect.top,
  panel.rect.width,
  panel.rect.height
]

describe('the panel a diagram opens in', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 1000)
    vi.stubGlobal('innerHeight', 800)
  })

  afterEach(() => {
    window.dispatchEvent(new window.PointerEvent('pointerup'))
    vi.unstubAllGlobals()
  })

  it('opens centred at the size asked, or as large as the window allows with a margin', () => {
    const panel = useResizable(MIN)
    expect(rectOf(panel)).toEqual([0, 0, 0, 0])
    panel.setCentered(400, 300)
    expect(rectOf(panel)).toEqual([300, 250, 400, 300])
    panel.setCentered(5000, 5000)
    expect(rectOf(panel)).toEqual([8, 8, 984, 784])
  })

  it('follows the pointer from the corner dragged, and holds the event to itself', () => {
    const panel = useResizable(MIN)
    panel.setCentered(400, 300)
    const [preventDefault, stopPropagation] = [vi.fn(), vi.fn()]
    panel.beginResize('se', { clientX: 700, clientY: 550, preventDefault, stopPropagation })
    expect([preventDefault, stopPropagation].map((spy) => spy.mock.calls.length)).toEqual([1, 1])
    movePointer(750, 570)
    expect(rectOf(panel)).toEqual([300, 250, 450, 320])
    movePointer(690, 540)
    expect(rectOf(panel)).toEqual([300, 250, 390, 290])
  })

  it('keeps the opposite corner where it was, its smallest size, and a margin inside the window', () => {
    const panel = useResizable(MIN)
    panel.setCentered(400, 300)
    panel.beginResize('nw', pointer(300, 250))
    movePointer(-5000, -5000)
    expect(rectOf(panel)).toEqual([8, 8, 692, 542])
    movePointer(5000, 5000)
    expect(rectOf(panel)).toEqual([500, 400, 200, 150])
    window.dispatchEvent(new window.PointerEvent('pointerup'))
    panel.beginResize('se', pointer(700, 550))
    movePointer(5000, 5000)
    expect(rectOf(panel)).toEqual([500, 400, 492, 392])
  })

  it('stops following once the pointer is let go', () => {
    const panel = useResizable(MIN)
    panel.setCentered(400, 300)
    panel.beginResize('se', pointer(700, 550))
    movePointer(750, 570)
    window.dispatchEvent(new window.PointerEvent('pointerup'))
    movePointer(900, 700)
    expect(rectOf(panel)).toEqual([300, 250, 450, 320])
  })
})
