import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, ref } from 'vue'
import { useClickThrough } from '../../../../src/Modules/QuickLook/Renderer/useClickThrough'

let card: HTMLElement
let inside: HTMLElement
let outside: HTMLElement

beforeEach(() => {
  card = document.createElement('div')
  inside = document.createElement('span')
  outside = document.createElement('div')
  card.append(inside)
  document.body.append(card, outside)
})

afterEach(() => {
  document.body.replaceChildren()
})

const fire = (
  type: 'mousemove' | 'mousedown',
  handler: (event: MouseEvent) => void,
  target: HTMLElement
): void => {
  const listen = (event: MouseEvent): void => {
    handler(event)
  }
  document.addEventListener(type, listen)
  target.dispatchEvent(new MouseEvent(type, { bubbles: true }))
  document.removeEventListener(type, listen)
}

function throughOver(held: Ref<HTMLElement | null>): {
  readonly move: (target: HTMLElement) => void
  readonly press: (target: HTMLElement) => void
  readonly forget: () => void
  readonly pointer: ReturnType<typeof vi.fn>
  readonly dismiss: ReturnType<typeof vi.fn>
} {
  const pointer = vi.fn()
  const dismiss = vi.fn()
  const through = useClickThrough(held, { pointer, dismiss })
  return {
    pointer,
    dismiss,
    move: (target): void => {
      fire('mousemove', through.onMove, target)
    },
    press: (target): void => {
      fire('mousedown', through.onPress, target)
    },
    forget: through.forget
  }
}

describe('the pointer over the window', () => {
  it('tells the window only as it crosses the edge of the card', () => {
    const through = throughOver(ref(card))
    through.move(inside)
    through.move(card)
    through.move(outside)
    through.move(outside)
    through.move(inside)
    expect(through.pointer.mock.calls).toEqual([[true], [false], [true]])
  })

  it('is never over a card that is not drawn', () => {
    const through = throughOver(ref(null))
    through.move(inside)
    expect(through.pointer.mock.calls).toEqual([[false]])
  })
})

describe('a summons', () => {
  it('forgets where the pointer was, since main takes the pointer back on every one', () => {
    const through = throughOver(ref(card))
    through.move(outside)
    through.forget()
    through.move(outside)
    expect(through.pointer.mock.calls).toEqual([[false], [false]])
  })
})

describe('a press', () => {
  it('outside the card puts it away, and inside it does not', () => {
    const through = throughOver(ref(card))
    through.press(inside)
    expect(through.dismiss).not.toHaveBeenCalled()
    through.press(outside)
    expect(through.dismiss).toHaveBeenCalledTimes(1)
  })
})
