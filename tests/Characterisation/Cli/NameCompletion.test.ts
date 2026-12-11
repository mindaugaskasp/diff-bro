import { describe, expect, it, vi } from 'vitest'
import { type Ref, ref } from 'vue'
import { type Completion, nameCompletion } from './rendererSubject'

const NAMES = ['Deploy — prod', 'Deploy — staging']

interface Typing {
  readonly name: Ref<string>
  readonly completion: Completion
}

function typing(typed = 'Dep', isReadOnly?: boolean): Typing {
  const name = ref(typed)
  const completion = nameCompletion({
    name,
    names: ref(NAMES),
    ...(isReadOnly === undefined ? {} : { isReadOnly: ref(isReadOnly) })
  })
  completion.field.value = {
    selectionStart: typed.length,
    selectionEnd: typed.length,
    scrollLeft: 0
  }
  return { name, completion }
}

// Presses a key and answers whether it was swallowed.
function isSwallowed(completion: Completion, key: string, modifiers: object = {}): boolean {
  const preventDefault = vi.fn()
  completion.onKeydown({ key, preventDefault, ...modifiers })
  return preventDefault.mock.calls.length > 0
}

describe('a name completed as it is typed', () => {
  // Shift+Tab is how a reader goes back; a modifier means something else was meant.
  it('never accepts on a modified key', () => {
    for (const modifier of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey']) {
      const { name, completion } = typing()
      expect(isSwallowed(completion, 'Tab', { [modifier]: true })).toBe(false)
      expect(isSwallowed(completion, 'ArrowRight', { [modifier]: true })).toBe(false)
      expect(name.value).toBe('Dep')
    }
  })

  // Tab is a candidate key in CJK input methods: a composition in flight owns it.
  it('never accepts while an input method is composing', () => {
    const { name, completion } = typing()
    expect(isSwallowed(completion, 'Tab', { isComposing: true })).toBe(false)
    expect(isSwallowed(completion, 'Tab', { keyCode: 229 })).toBe(false)
    expect(name.value).toBe('Dep')
  })

  // A read-only input still takes focus and still hears keys.
  it('offers nothing at all in a read-only field', () => {
    const { name, completion } = typing('Dep', true)
    expect(completion.ghost.value).toBe('')
    expect(isSwallowed(completion, 'Tab')).toBe(false)
    expect(name.value).toBe('Dep')
    expect(typing('Dep', false).completion.ghost.value).toBe('loy — ')
  })

  it('leaves every other key alone, and every key when nothing is offered', () => {
    const { name, completion } = typing()
    for (const key of ['a', 'Escape', 'Enter', 'ArrowLeft', 'Backspace']) {
      expect(isSwallowed(completion, key)).toBe(false)
    }
    expect(name.value).toBe('Dep')
    const nothing = typing('zzz')
    expect(nothing.completion.ghost.value).toBe('')
    expect(isSwallowed(nothing.completion, 'Tab')).toBe(false)
    expect(nothing.name.value).toBe('zzz')
  })

  it('offers as far as every match agrees, and Tab takes it', () => {
    const { name, completion } = typing()
    expect(completion.ghost.value).toBe('loy — ')
    expect(isSwallowed(completion, 'Tab')).toBe(true)
    expect(name.value).toBe('Deploy — ')
    expect(completion.ghost.value).toBe('')
  })

  it('takes it on the right arrow only with the caret at the very end and nothing selected', () => {
    const atEnd = typing()
    expect(isSwallowed(atEnd.completion, 'ArrowRight')).toBe(true)
    expect(atEnd.name.value).toBe('Deploy — ')
    for (const caret of [
      { selectionStart: 1, selectionEnd: 1 },
      { selectionStart: 0, selectionEnd: 3 },
      { selectionStart: 3, selectionEnd: 4 }
    ]) {
      const { name, completion } = typing()
      completion.field.value = caret
      expect(isSwallowed(completion, 'ArrowRight')).toBe(false)
      expect(name.value).toBe('Dep')
      expect(isSwallowed(completion, 'Tab')).toBe(true)
    }
  })

  it('survives a key or a scroll before the field is mounted', () => {
    const { name, completion } = typing()
    completion.field.value = null
    expect(isSwallowed(completion, 'ArrowRight')).toBe(false)
    expect(isSwallowed(completion, 'Tab')).toBe(true)
    expect(name.value).toBe('Deploy — ')
    completion.onScroll()
    completion.field.value = { scrollLeft: 7 }
    completion.onScroll()
  })

  // The overlay has to follow or the ghost detaches from the caret.
  it('scrolls the ghost with the field', () => {
    const { completion } = typing()
    const overlay = { scrollLeft: 0 }
    completion.field.value = { selectionStart: 3, selectionEnd: 3, scrollLeft: 42 }
    completion.overlay.value = overlay
    completion.onScroll()
    expect(overlay.scrollLeft).toBe(42)
  })
})

// A field whose document takes the insert, or refuses it.
function editor(
  typed: string,
  isInserting: boolean
): {
  readonly name: Ref<string>
  readonly completion: Completion
  readonly steps: unknown[][]
} {
  const { name, completion } = typing(typed)
  const steps: unknown[][] = []
  completion.field.value = {
    value: typed,
    selectionStart: 1,
    selectionEnd: 2,
    focus: (): void => {
      steps.push(['focus'])
    },
    setSelectionRange: (start: number, end: number): void => {
      steps.push(['select', start, end])
    },
    ownerDocument: {
      ['execCommand']: (...given: unknown[]): boolean => {
        steps.push(given)
        return isInserting
      }
    }
  }
  return { name, completion, steps }
}

describe('accepting through the browser, so undo gives the typing back', () => {
  // The insert happens at the caret and replaces the selection, but the ghost
  // is drawn at the end: without the collapse Tab splices into the middle.
  it('moves the caret to the end, then inserts, and writes nothing itself', () => {
    const { name, completion, steps } = editor('Dep', true)
    expect(isSwallowed(completion, 'Tab')).toBe(true)
    expect(steps).toEqual([['focus'], ['select', 3, 3], ['insertText', false, 'loy — ']])
    expect(name.value).toBe('Dep')
  })

  it('writes the name itself when the browser refuses the insert', () => {
    const { name, completion, steps } = editor('Dep', false)
    expect(isSwallowed(completion, 'Tab')).toBe(true)
    expect(steps).toHaveLength(3)
    expect(name.value).toBe('Deploy — ')
  })
})
