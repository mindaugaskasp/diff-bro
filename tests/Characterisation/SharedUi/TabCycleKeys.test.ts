import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWith } from './harness'
import { tabCycleAction, useTabCycleKeys } from './subject'

const key = (init: KeyboardEventInit): KeyboardEvent =>
  new KeyboardEvent('keydown', { key: 'Tab', ...init })

const press = (target: EventTarget, init: KeyboardEventInit): KeyboardEvent => {
  const pressed = new KeyboardEvent('keydown', {
    key: 'Tab',
    bubbles: true,
    cancelable: true,
    ...init
  })
  target.dispatchEvent(pressed)
  return pressed
}

describe('Ctrl+Tab between tabs', () => {
  it('moves forward with Ctrl+Tab and back with Ctrl+Shift+Tab', () => {
    expect(tabCycleAction(key({ ctrlKey: true }))).toBe('tab-next')
    expect(tabCycleAction(key({ ctrlKey: true, shiftKey: true }))).toBe('tab-prev')
  })

  it('leaves plain Tab, and Tab with other modifiers, to the page', () => {
    expect(tabCycleAction(key({}))).toBeNull()
    expect(tabCycleAction(key({ shiftKey: true }))).toBeNull()
    expect(tabCycleAction(key({ metaKey: true }))).toBeNull()
    expect(tabCycleAction(key({ ctrlKey: true, altKey: true }))).toBeNull()
    expect(tabCycleAction(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }))).toBeNull()
  })
})

describe('useTabCycleKeys', () => {
  const mounted = { unmount: (): void => undefined }
  afterEach(() => {
    mounted.unmount()
    mounted.unmount = (): void => undefined
    document.body.innerHTML = ''
  })

  it('runs the cycle and keeps the key from anything below the window', () => {
    const run = vi.fn()
    mounted.unmount = mountWith(() => {
      useTabCycleKeys(run)
    })
    const field = document.createElement('input')
    document.body.append(field)
    const heard = vi.fn()
    field.addEventListener('keydown', heard)
    const pressed = press(field, { ctrlKey: true, shiftKey: true })
    expect(run).toHaveBeenCalledWith('tab-prev')
    expect(pressed.defaultPrevented).toBe(true)
    expect(heard).not.toHaveBeenCalled()
  })

  it('leaves a plain Tab to focus', () => {
    const run = vi.fn()
    mounted.unmount = mountWith(() => {
      useTabCycleKeys(run)
    })
    const pressed = press(document.body, {})
    expect(run).not.toHaveBeenCalled()
    expect(pressed.defaultPrevented).toBe(false)
  })

  it('stops listening once unmounted', () => {
    const run = vi.fn()
    mounted.unmount = mountWith(() => {
      useTabCycleKeys(run)
    })
    mounted.unmount()
    mounted.unmount = (): void => undefined
    press(document.body, { ctrlKey: true })
    expect(run).not.toHaveBeenCalled()
  })
})
