import { type Mock, describe, expect, it, vi } from 'vitest'
import { usePopover } from '../../../../src/Shared/Ui/Menu/usePopover'

interface KeyPress {
  readonly key: string
  readonly stopPropagation: Mock<() => void>
}

const pressOf = (key: string): KeyPress => ({ key, stopPropagation: vi.fn<() => void>() })

describe('usePopover', () => {
  it('starts closed and toggles', () => {
    const popover = usePopover()
    expect(popover.open.value).toBe(false)
    popover.toggle()
    expect(popover.open.value).toBe(true)
    popover.toggle()
    expect(popover.open.value).toBe(false)
  })

  it('runs onOpen only when it opens, never when it shuts', () => {
    const onOpen = vi.fn()
    const popover = usePopover({ onOpen })
    popover.toggle()
    expect(onOpen).toHaveBeenCalledTimes(1)
    popover.toggle()
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape and stops the key reaching a dialog behind it', () => {
    const popover = usePopover()
    popover.toggle()
    const escape = pressOf('Escape')
    popover.onKeydown(escape)
    expect(popover.open.value).toBe(false)
    expect(escape.stopPropagation).toHaveBeenCalled()
  })

  it('lets Escape through when it is already closed', () => {
    const popover = usePopover()
    const escape = pressOf('Escape')
    popover.onKeydown(escape)
    expect(escape.stopPropagation).not.toHaveBeenCalled()
  })

  it('ignores any other key', () => {
    const popover = usePopover()
    popover.toggle()
    popover.onKeydown(pressOf('Enter'))
    expect(popover.open.value).toBe(true)
  })

  it('closes on a press that starts and ends on the backdrop', () => {
    const popover = usePopover()
    popover.toggle()
    const backdropElement = new EventTarget()
    popover.backdrop.onPointerDown({ target: backdropElement, currentTarget: backdropElement })
    popover.backdrop.onClick({ target: backdropElement, currentTarget: backdropElement })
    expect(popover.open.value).toBe(false)
  })

  it('survives a drag that began inside the panel and released on the backdrop', () => {
    const popover = usePopover()
    popover.toggle()
    const backdropElement = new EventTarget()
    const insideElement = new EventTarget()
    popover.backdrop.onPointerDown({ target: insideElement, currentTarget: backdropElement })
    popover.backdrop.onClick({ target: backdropElement, currentTarget: backdropElement })
    expect(popover.open.value).toBe(true)
  })
})
