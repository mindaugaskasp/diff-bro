import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'
import { mountWith } from '../SharedUi/harness'
import { type KeyPress, presentationKeydown, usePresentationKeys } from './subject'

type Exit = ReturnType<typeof vi.fn<() => void>>

const held = { exit: vi.fn<() => void>(), presenting: ref(true) }

const pressOf = (key: string, target: Element | null = null): KeyPress & { prevented: Exit } => {
  const prevented = vi.fn<() => void>()
  return { key, preventDefault: prevented, target, prevented }
}

beforeEach(() => {
  held.exit = vi.fn<() => void>()
  held.presenting = ref(true)
})
afterEach(() => {
  document.body.replaceChildren()
})

const pressKey = (pressed: KeyPress): void => {
  presentationKeydown(pressed, { presenting: held.presenting, exit: held.exit })
}

describe('presentationKeydown', () => {
  it('leaves presentation mode on Escape', () => {
    const pressed = pressOf('Escape')
    pressKey(pressed)
    expect(held.exit).toHaveBeenCalledOnce()
    expect(pressed.prevented).toHaveBeenCalled()
  })

  it('does nothing when not presenting', () => {
    held.presenting.value = false
    const pressed = pressOf('Escape')
    pressKey(pressed)
    expect(held.exit).not.toHaveBeenCalled()
    expect(pressed.prevented).not.toHaveBeenCalled()
  })

  it('ignores every other key', () => {
    for (const key of ['a', 'Enter', 'Tab', 'ArrowDown', 'F5', ' ']) pressKey(pressOf(key))
    expect(held.exit).not.toHaveBeenCalled()
  })

  it('leaves Escape alone while a dialog is open', () => {
    const dialog = document.createElement('div')
    dialog.className = 'dialog-backdrop'
    document.body.replaceChildren(dialog)
    pressKey(pressOf('Escape'))
    expect(held.exit).not.toHaveBeenCalled()
  })

  it('leaves Escape alone inside the editor', () => {
    const editor = document.createElement('div')
    editor.className = 'monaco-editor'
    const inner = document.createElement('textarea')
    editor.append(inner)
    document.body.replaceChildren(editor)
    pressKey(pressOf('Escape', inner))
    expect(held.exit).not.toHaveBeenCalled()
  })
})

const escape = (): KeyboardEvent => {
  const pressed = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  document.body.dispatchEvent(pressed)
  return pressed
}

describe('usePresentationKeys', () => {
  const mounted = { unmount: (): void => undefined }
  beforeEach(() => {
    setActivePinia(createPinia())
    useUiStore().presenting = true
    mounted.unmount = mountWith(() => {
      usePresentationKeys()
    })
  })
  afterEach(() => {
    mounted.unmount()
  })

  it('ends the presentation of the window on Escape, and keeps the key', () => {
    const pressed = escape()
    expect([useUiStore().presenting, pressed.defaultPrevented]).toEqual([false, true])
  })

  it('hears the key before a child that stops it', () => {
    const field = document.createElement('input')
    field.addEventListener('keydown', (pressed) => {
      pressed.stopPropagation()
    })
    document.body.append(field)
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(useUiStore().presenting).toBe(false)
  })

  it('stops listening once unmounted', () => {
    mounted.unmount()
    mounted.unmount = (): void => undefined
    const pressed = escape()
    expect([useUiStore().presenting, pressed.defaultPrevented]).toEqual([true, false])
  })
})
