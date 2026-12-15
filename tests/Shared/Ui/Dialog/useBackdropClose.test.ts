import { describe, expect, it, vi } from 'vitest'
import { useBackdropClose } from '../../../../src/Shared/Ui/Dialog/useBackdropClose'

const backdrop = new EventTarget()
const panel = new EventTarget()
const eventOn = (target: EventTarget): Pick<Event, 'target' | 'currentTarget'> => ({
  target,
  currentTarget: backdrop
})

describe('useBackdropClose', () => {
  it('closes when the press and the click both land on the backdrop', () => {
    const close = vi.fn()
    const { onPointerDown, onClick } = useBackdropClose(close)
    onPointerDown(eventOn(backdrop))
    onClick(eventOn(backdrop))
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('does not close when a drag starts on the panel and releases on the backdrop', () => {
    const close = vi.fn()
    const { onPointerDown, onClick } = useBackdropClose(close)
    onPointerDown(eventOn(panel))
    onClick(eventOn(backdrop))
    expect(close).not.toHaveBeenCalled()
  })

  it('does not close on a click that bubbles up from inside the panel', () => {
    const close = vi.fn()
    const { onPointerDown, onClick } = useBackdropClose(close)
    onPointerDown(eventOn(backdrop))
    onClick(eventOn(panel))
    expect(close).not.toHaveBeenCalled()
  })

  it('re-arms each interaction: a real backdrop click still closes after a drag', () => {
    const close = vi.fn()
    const { onPointerDown, onClick } = useBackdropClose(close)
    onPointerDown(eventOn(panel))
    onClick(eventOn(backdrop))
    onPointerDown(eventOn(backdrop))
    onClick(eventOn(backdrop))
    expect(close).toHaveBeenCalledTimes(1)
  })
})
