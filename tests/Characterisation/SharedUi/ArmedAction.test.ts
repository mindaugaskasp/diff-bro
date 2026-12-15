import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountFor } from './harness'
import { type ArmedAction, useArmedAction } from './subject'

let unmount = (): void => undefined

const armedButton = (run: () => void, windowMs?: number): ArmedAction => {
  const mounted = mountFor(() => useArmedAction(run, windowMs))
  unmount = mounted.unmount
  return mounted.answer
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  unmount()
  unmount = (): void => undefined
  vi.useRealTimers()
})

describe('useArmedAction', () => {
  it('arms on the first press and runs nothing', () => {
    const run = vi.fn()
    const button = armedButton(run)
    expect(button.armed.value).toBe(false)
    button.trigger()
    expect(button.armed.value).toBe(true)
    expect(run).not.toHaveBeenCalled()
  })

  it('runs on a second press inside the window, and disarms', () => {
    const run = vi.fn()
    const button = armedButton(run, 1000)
    button.trigger()
    vi.advanceTimersByTime(999)
    button.trigger()
    expect(run).toHaveBeenCalledOnce()
    expect(button.armed.value).toBe(false)
    vi.advanceTimersByTime(5000)
    expect(run).toHaveBeenCalledOnce()
  })

  it('disarms itself after three seconds by default', () => {
    const button = armedButton(vi.fn())
    button.trigger()
    vi.advanceTimersByTime(2999)
    expect(button.armed.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(button.armed.value).toBe(false)
  })

  it('a press after the window lapsed arms again rather than running', () => {
    const run = vi.fn()
    const button = armedButton(run, 500)
    button.trigger()
    vi.advanceTimersByTime(500)
    button.trigger()
    expect(run).not.toHaveBeenCalled()
    expect(button.armed.value).toBe(true)
  })

  it('a third press arms afresh once the second has run', () => {
    const run = vi.fn()
    const button = armedButton(run)
    button.trigger()
    button.trigger()
    button.trigger()
    expect(run).toHaveBeenCalledOnce()
    expect(button.armed.value).toBe(true)
  })

  it('drops its timer when the component goes away', () => {
    const button = armedButton(vi.fn())
    button.trigger()
    unmount()
    unmount = (): void => undefined
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(button.armed.value).toBe(true)
  })
})
