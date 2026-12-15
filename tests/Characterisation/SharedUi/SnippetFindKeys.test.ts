import { type Mock, afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useSnippetFindKeys } from './subject'

const listening = { stop: (): void => undefined }
afterEach(() => {
  listening.stop()
  listening.stop = (): void => undefined
  document.body.innerHTML = ''
})

function setup({ isVisible = true, isEditing = true } = {}): {
  root: HTMLElement
  openFind: Mock<(withReplace: boolean) => void>
} {
  const root = document.createElement('section')
  document.body.append(root)
  Object.defineProperty(root, 'offsetParent', { get: () => (isVisible ? document.body : null) })
  const openFind = vi.fn<(withReplace: boolean) => void>()
  listening.stop = useSnippetFindKeys({
    root: ref(root),
    editing: ref(isEditing),
    openFind,
    isMac: true
  })
  return { root, openFind }
}

const press = (target: EventTarget, init: KeyboardEventInit): KeyboardEvent => {
  const pressed = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(pressed)
  return pressed
}

describe('useSnippetFindKeys', () => {
  it('opens find with replace when focus is nowhere in particular', () => {
    const { openFind } = setup()
    press(document.body, { key: 'f', metaKey: true })
    expect(openFind).toHaveBeenCalledWith(true)
  })

  it('opens find only while viewing', () => {
    const { openFind } = setup({ isEditing: false })
    press(document.body, { key: 'f', metaKey: true })
    expect(openFind).toHaveBeenCalledWith(false)
  })

  it('opens with replace for the replace chord, even while viewing', () => {
    const { openFind } = setup({ isEditing: false })
    const pressed = press(document.body, { key: 'ƒ', code: 'KeyF', metaKey: true, altKey: true })
    expect(openFind).toHaveBeenCalledWith(true)
    expect(pressed.defaultPrevented).toBe(true)
  })

  it('stands down when this snippet is not the one on screen', () => {
    const { openFind } = setup({ isVisible: false })
    press(document.body, { key: 'f', metaKey: true })
    expect(openFind).not.toHaveBeenCalled()
  })

  it('leaves a key that started inside Monaco to Monaco', () => {
    const { root, openFind } = setup()
    const monaco = document.createElement('div')
    monaco.className = 'monaco-editor'
    root.append(monaco)
    press(monaco, { key: 'f', metaKey: true })
    expect(openFind).not.toHaveBeenCalled()
  })

  it('stays out of a dialog that owns the keyboard', () => {
    const { openFind } = setup()
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(dialog)
    press(dialog, { key: 'f', metaKey: true })
    expect(openFind).not.toHaveBeenCalled()
    dialog.remove()
  })

  it('leaves other keys alone', () => {
    const { openFind } = setup()
    const pressed = press(document.body, { key: 'g', metaKey: true })
    expect(openFind).not.toHaveBeenCalled()
    expect(pressed.defaultPrevented).toBe(false)
  })

  it('stops listening once stopped', () => {
    const { openFind } = setup()
    listening.stop()
    press(document.body, { key: 'f', metaKey: true })
    expect(openFind).not.toHaveBeenCalled()
  })
})
