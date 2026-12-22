import { describe, expect, it } from 'vitest'
import { useFold } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/useFold'

function press(fold: ReturnType<typeof useFold>, key: string): KeyboardEvent {
  const pressed = new KeyboardEvent('keydown', { key, cancelable: true })
  fold.onKeydown(pressed)
  return pressed
}

describe('useFold', () => {
  it('starts as it is told, and a click flips it', () => {
    const fold = useFold({ isFoldable: () => true, isOpen: false })
    expect(fold.isOpen.value).toBe(false)
    fold.toggle()
    expect(fold.isOpen.value).toBe(true)
    fold.toggle()
    expect(fold.isOpen.value).toBe(false)
  })

  it.each(['Enter', ' '])('flips on %j, as a button does', (key) => {
    const fold = useFold({ isFoldable: () => true, isOpen: true })
    expect(press(fold, key).defaultPrevented).toBe(true)
    expect(fold.isOpen.value).toBe(false)
    press(fold, key)
    expect(fold.isOpen.value).toBe(true)
  })

  it('opens on the right arrow and closes on the left, whichever it was', () => {
    const fold = useFold({ isFoldable: () => true, isOpen: false })
    press(fold, 'ArrowLeft')
    expect(fold.isOpen.value).toBe(false)
    expect(press(fold, 'ArrowRight').defaultPrevented).toBe(true)
    press(fold, 'ArrowRight')
    expect(fold.isOpen.value).toBe(true)
    press(fold, 'ArrowLeft')
    expect(fold.isOpen.value).toBe(false)
  })

  it('leaves every other key alone', () => {
    const fold = useFold({ isFoldable: () => true, isOpen: true })
    expect(press(fold, 'ArrowDown').defaultPrevented).toBe(false)
    expect(fold.isOpen.value).toBe(true)
  })

  it('reads as a button that says whether it is open', () => {
    const fold = useFold({ isFoldable: () => true, isOpen: true })
    expect(fold.rowAttrs.value).toEqual({ role: 'button', tabindex: 0, 'aria-expanded': true })
    fold.toggle()
    expect(fold.rowAttrs.value['aria-expanded']).toBe(false)
  })

  it('is nothing to press where there is nothing to fold', () => {
    const fold = useFold({ isFoldable: () => false, isOpen: true })
    expect(fold.rowAttrs.value).toEqual({})
    fold.toggle()
    expect(press(fold, 'Enter').defaultPrevented).toBe(false)
    expect(fold.isOpen.value).toBe(true)
  })
})
