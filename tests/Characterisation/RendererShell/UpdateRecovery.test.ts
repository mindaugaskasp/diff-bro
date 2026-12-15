import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installUpdateRecovery } from './errorsSubject'

const GUARD = 'diffbro.staleChunkRelaunch'
let relaunch: ReturnType<typeof vi.fn>
const installed: [string, EventListenerOrEventListenerObject][] = []

const install = (): void => {
  const listen = vi.spyOn(window, 'addEventListener')
  installUpdateRecovery()
  for (const [type, listener] of listen.mock.calls) installed.push([type, listener])
  listen.mockRestore()
}

const staleChunk = (): Event => {
  const event = new Event('vite:preloadError', { cancelable: true })
  window.dispatchEvent(event)
  return event
}

beforeEach(() => {
  localStorage.clear()
  relaunch = vi.fn()
  Reflect.set(window, 'api', { relaunch })
  vi.useFakeTimers()
})
afterEach(() => {
  for (const [type, listener] of installed.splice(0)) window.removeEventListener(type, listener)
  vi.useRealTimers()
  vi.unstubAllEnvs()
  Reflect.deleteProperty(window, 'api')
})

describe('a development build', () => {
  it('installs nothing: a stale chunk there is the reload churning', () => {
    vi.stubEnv('PROD', false)
    install()
    expect(installed).toEqual([])
    const event = staleChunk()
    expect(relaunch).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('leaves a guard from an earlier run where it is', () => {
    vi.stubEnv('PROD', false)
    localStorage.setItem(GUARD, '1')
    install()
    vi.advanceTimersByTime(60_000)
    expect(localStorage.getItem(GUARD)).toBe('1')
  })
})

describe('a packaged build', () => {
  beforeEach(() => {
    vi.stubEnv('PROD', true)
  })

  it('relaunches once on a chunk that no longer matches the disk', () => {
    install()
    const event = staleChunk()
    expect(event.defaultPrevented).toBe(true)
    expect(relaunch).toHaveBeenCalledOnce()
    expect(localStorage.getItem(GUARD)).toBe('1')
  })

  it('does not relaunch again while the guard is set', () => {
    install()
    staleChunk()
    const again = staleChunk()
    expect(relaunch).toHaveBeenCalledOnce()
    expect(again.defaultPrevented).toBe(true)
  })

  it('does not relaunch on the boot after one, so a broken chunk shows its error', () => {
    localStorage.setItem(GUARD, '1')
    install()
    staleChunk()
    expect(relaunch).not.toHaveBeenCalled()
  })

  it('clears the guard after fifteen seconds of a clean run', () => {
    localStorage.setItem(GUARD, '1')
    install()
    vi.advanceTimersByTime(14_999)
    expect(localStorage.getItem(GUARD)).toBe('1')
    vi.advanceTimersByTime(1)
    expect(localStorage.getItem(GUARD)).toBeNull()
  })
})
