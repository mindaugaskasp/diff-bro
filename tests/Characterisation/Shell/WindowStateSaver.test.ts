import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStateSaver } from './mainSubject'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

interface Desk {
  readonly win: { isClosed: boolean }
  readonly snapshot: ReturnType<typeof vi.fn<() => { width: number }>>
  readonly write: ReturnType<typeof vi.fn<(state: unknown) => void>>
  readonly saver: ReturnType<typeof createStateSaver>
}

function setUp(delayMs?: number): Desk {
  const win = { isClosed: false }
  const snapshot = vi.fn(() => {
    if (win.isClosed) throw new Error('Object has been destroyed')
    return { width: 800 }
  })
  const write = vi.fn<(state: unknown) => void>()
  const saver = createStateSaver({
    snapshot,
    write,
    isGone: () => win.isClosed,
    ...(delayMs === undefined ? {} : { delayMs })
  })
  return { win, snapshot, write, saver }
}

describe('saving window bounds', () => {
  it('saves once, after the last of a burst of moves', () => {
    const { saver, write } = setUp()
    saver.soon()
    saver.soon()
    vi.advanceTimersByTime(500)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('never reaches a window closed while a save was pending', () => {
    const { win, saver, write } = setUp()
    saver.soon()
    saver.now()
    win.isClosed = true
    expect(() => vi.advanceTimersByTime(500)).not.toThrow()
    expect(write).toHaveBeenCalledTimes(1)
  })
})

describe('saving window bounds — the timing', () => {
  it('waits 500 ms by default, counted from the last move', () => {
    const { saver, write } = setUp()
    saver.soon()
    vi.advanceTimersByTime(300)
    saver.soon()
    vi.advanceTimersByTime(499)
    expect(write).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(write).toHaveBeenCalledWith({ width: 800 })
  })

  it('waits the delay it is given', () => {
    const { saver, write } = setUp(50)
    saver.soon()
    vi.advanceTimersByTime(50)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('writes at once on now, with a fresh snapshot', () => {
    const { saver, write, snapshot } = setUp()
    saver.now()
    expect(snapshot).toHaveBeenCalledTimes(1)
    expect(write).toHaveBeenCalledWith({ width: 800 })
  })

  it('schedules again after a now', () => {
    const { saver, write } = setUp()
    saver.now()
    saver.soon()
    vi.advanceTimersByTime(500)
    expect(write).toHaveBeenCalledTimes(2)
  })
})

describe('saving window bounds — a closed window', () => {
  it('skips a pending save once the window is gone, without asking it for bounds', () => {
    const { win, saver, write, snapshot } = setUp()
    saver.soon()
    win.isClosed = true
    vi.advanceTimersByTime(500)
    expect(snapshot).not.toHaveBeenCalled()
    expect(write).not.toHaveBeenCalled()
  })

  it('writes nothing on now once the window is gone', () => {
    const { win, saver, write } = setUp()
    win.isClosed = true
    expect(() => {
      saver.now()
    }).not.toThrow()
    expect(write).not.toHaveBeenCalled()
  })
})
