import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PASTE_GESTURES } from '../../../../src/App/MainProcess/Comparison/pasteGestures'

type Key = Readonly<Record<string, unknown>>

function watchedPage(): { contents: EventEmitter; press: (key: Key) => void } {
  const contents = new EventEmitter()
  PASTE_GESTURES.watch(contents)
  const press = (key: Key): void => {
    contents.emit(
      'before-input-event',
      {},
      { type: 'keyDown', key: 'v', control: false, meta: false, alt: false, ...key }
    )
  }
  return { contents, press }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('PASTE_GESTURES', () => {
  it('answers yes once for the page whose own Ctrl or Cmd+V just came in', () => {
    const { contents, press } = watchedPage()
    press({ control: true })
    expect(PASTE_GESTURES.hasFreshPaste(contents)).toBe(true)
    expect(PASTE_GESTURES.hasFreshPaste(contents)).toBe(false)
    press({ meta: true, key: 'V' })
    expect(PASTE_GESTURES.hasFreshPaste(contents)).toBe(true)
  })

  it('answers no for another key, a key released, Alt held, or another page', () => {
    const { contents, press } = watchedPage()
    const other = watchedPage()
    press({ control: true, key: 'c' })
    press({ control: true, type: 'keyUp' })
    press({ control: true, alt: true })
    press({})
    expect(PASTE_GESTURES.hasFreshPaste(contents)).toBe(false)
    press({ control: true })
    expect(PASTE_GESTURES.hasFreshPaste(other.contents)).toBe(false)
    expect(PASTE_GESTURES.hasFreshPaste(null)).toBe(false)
    expect(PASTE_GESTURES.hasFreshPaste('page')).toBe(false)
  })

  it('answers no once the press is more than two seconds old', () => {
    vi.useFakeTimers()
    const { contents, press } = watchedPage()
    press({ control: true })
    vi.advanceTimersByTime(2001)
    expect(PASTE_GESTURES.hasFreshPaste(contents)).toBe(false)
  })
})
