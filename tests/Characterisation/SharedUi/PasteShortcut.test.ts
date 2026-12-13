import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWith } from './harness'
import { type ChordPress, isEditableTarget, isPasteChord, usePasteShortcut } from './subject'

const chord = (over: Partial<ChordPress>): ChordPress => ({
  key: 'v',
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...over
})

const press = (target: EventTarget, init: KeyboardEventInit): KeyboardEvent => {
  const pressed = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(pressed)
  return pressed
}

describe('isPasteChord', () => {
  it('accepts Ctrl+V and Cmd+V', () => {
    expect(isPasteChord(chord({ ctrlKey: true }))).toBe(true)
    expect(isPasteChord(chord({ metaKey: true }))).toBe(true)
    expect(isPasteChord(chord({ ctrlKey: true, key: 'V' }))).toBe(true)
  })

  it('rejects V without a modifier, and modifier combos with alt/shift', () => {
    expect(isPasteChord(chord({}))).toBe(false)
    expect(isPasteChord(chord({ ctrlKey: true, shiftKey: true }))).toBe(false)
    expect(isPasteChord(chord({ ctrlKey: true, altKey: true }))).toBe(false)
    expect(isPasteChord(chord({ ctrlKey: true, key: 'c' }))).toBe(false)
  })
})

describe('isEditableTarget', () => {
  it('is true for inputs, textareas, and contenteditable', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true)
    expect(isEditableTarget({ tagName: 'TEXTAREA' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
  })
  it('is false for non-editable elements and null', () => {
    expect(isEditableTarget({ tagName: 'DIV' })).toBe(false)
    expect(isEditableTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })
})

describe('usePasteShortcut', () => {
  const mounted = { unmount: (): void => undefined }
  afterEach(() => {
    mounted.unmount()
    mounted.unmount = (): void => undefined
    document.body.innerHTML = ''
  })

  const listen = (onPaste: () => void): void => {
    mounted.unmount = mountWith(() => {
      usePasteShortcut(onPaste)
    })
  }

  it('runs the paste for the chord outside a field, and keeps the key', () => {
    const onPaste = vi.fn()
    listen(onPaste)
    const pressed = press(document.body, { key: 'v', ctrlKey: true })
    expect(onPaste).toHaveBeenCalledOnce()
    expect(pressed.defaultPrevented).toBe(true)
  })

  it('leaves the chord to a text field', () => {
    const onPaste = vi.fn()
    listen(onPaste)
    const field = document.createElement('textarea')
    document.body.append(field)
    const pressed = press(field, { key: 'v', metaKey: true })
    expect(onPaste).not.toHaveBeenCalled()
    expect(pressed.defaultPrevented).toBe(false)
  })

  it('leaves the chord alone while a field has focus, wherever the key lands', () => {
    const onPaste = vi.fn()
    listen(onPaste)
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    press(window, { key: 'v', ctrlKey: true })
    expect(onPaste).not.toHaveBeenCalled()
  })

  it('ignores any other key', () => {
    const onPaste = vi.fn()
    listen(onPaste)
    press(document.body, { key: 'c', ctrlKey: true })
    expect(onPaste).not.toHaveBeenCalled()
  })

  it('stops listening once unmounted', () => {
    const onPaste = vi.fn()
    listen(onPaste)
    mounted.unmount()
    mounted.unmount = (): void => undefined
    press(document.body, { key: 'v', ctrlKey: true })
    expect(onPaste).not.toHaveBeenCalled()
  })
})
