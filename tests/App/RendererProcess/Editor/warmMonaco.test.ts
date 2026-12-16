import { afterEach, describe, expect, it, vi } from 'vitest'

const loads = vi.hoisted(() => ({ count: 0 }))

vi.mock('../../../../src/App/RendererProcess/Editor/monacoReady', () => ({
  monacoReady: async (): Promise<void> => {
    loads.count += 1
    return Promise.resolve()
  }
}))

const { warmMonaco } = await import('../../../../src/App/RendererProcess/Editor/warmMonaco')

afterEach(() => {
  loads.count = 0
  Reflect.deleteProperty(window, 'requestIdleCallback')
  vi.useRealTimers()
})

describe('Monaco warmed ahead of the first editor', () => {
  it('loads in the first idle moment', () => {
    const idle: (() => void)[] = []
    Reflect.set(window, 'requestIdleCallback', (run: () => void): void => {
      idle.push(run)
    })
    warmMonaco()
    expect(loads.count).toBe(0)
    for (const run of idle) run()
    expect(loads.count).toBe(1)
  })

  it('loads after a short wait where the page has no idle callback', () => {
    vi.useFakeTimers()
    warmMonaco()
    vi.advanceTimersByTime(1499)
    expect(loads.count).toBe(0)
    vi.advanceTimersByTime(1)
    expect(loads.count).toBe(1)
  })
})
