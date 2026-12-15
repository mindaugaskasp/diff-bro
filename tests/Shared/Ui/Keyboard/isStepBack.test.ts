import { describe, expect, it } from 'vitest'
import { isStepBack } from '../../../../src/Shared/Ui/Keyboard/isStepBack'

type Pressed = Partial<
  Record<'repeat' | 'isComposing' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey', boolean>
>

// A KeyboardEvent, faked down to what the check reads.
function leftOn(target: unknown, pressed: Pressed = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', ...pressed })
  Object.defineProperty(event, 'target', { value: target })
  return event
}

const caretAt = (start: number, end = start): Record<string, number> => ({
  selectionStart: start,
  selectionEnd: end
})

function element(tag: string, type?: string): HTMLElement {
  const made = document.createElement(tag)
  if (type !== undefined) made.setAttribute('type', type)
  return made
}

describe('isStepBack', () => {
  it('steps back from a caret at the start', () => {
    expect(isStepBack(leftOn(caretAt(0)))).toBe(true)
  })

  it('leaves a caret with room to move, or a selection to collapse', () => {
    expect(isStepBack(leftOn(caretAt(2)))).toBe(false)
    expect(isStepBack(leftOn(caretAt(0, 4)))).toBe(false)
  })

  it('stops at the start when the key is held', () => {
    expect(isStepBack(leftOn(caretAt(0), { repeat: true }))).toBe(false)
  })

  it('leaves text in the middle of a composition to the input method', () => {
    expect(isStepBack(leftOn(caretAt(0), { isComposing: true }))).toBe(false)
  })

  it.each(['shiftKey', 'altKey', 'metaKey', 'ctrlKey'] as const)(
    'leaves a %s chord alone',
    (held) => {
      expect(isStepBack(leftOn(caretAt(0), { [held]: true }))).toBe(false)
    }
  )

  it('steps back from a control that has no use for the key', () => {
    expect(isStepBack(leftOn(element('button')))).toBe(true)
    expect(isStepBack(leftOn(element('input', 'checkbox')))).toBe(true)
    expect(isStepBack(leftOn(element('div')))).toBe(true)
    expect(isStepBack(leftOn(null))).toBe(true)
    expect(isStepBack(leftOn({}))).toBe(true)
  })

  it('leaves a control that moves with ← without reporting a caret', () => {
    expect(isStepBack(leftOn(element('select')))).toBe(false)
    expect(isStepBack(leftOn(element('input', 'datetime-local')))).toBe(false)
    const editable = element('div')
    editable.setAttribute('contenteditable', '')
    expect(isStepBack(leftOn(editable))).toBe(false)
  })

  it('answers no for any other key', () => {
    const right = new KeyboardEvent('keydown', { key: 'ArrowRight' })
    Object.defineProperty(right, 'target', { value: caretAt(0) })
    expect(isStepBack(right)).toBe(false)
  })
})
