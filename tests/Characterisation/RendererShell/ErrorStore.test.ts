import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { errorShelf } from './errorsSubject'

let logError: ReturnType<typeof vi.fn>

beforeEach(() => {
  setActivePinia(createPinia())
  logError = vi.fn()
  Reflect.set(window, 'api', { logError })
})
afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(window, 'api')
})

const errorNamed = (message: string, name: string): Error => {
  const error = new Error(message)
  error.name = name
  return error
}

describe('noise the reader cannot act on', () => {
  it('drops cancellations, the resize loop and an opaque script error, unlogged', () => {
    const shelf = errorShelf()
    const noise: unknown[] = [
      new Error('Canceled'),
      new Error('operation cancelled'),
      { reason: errorNamed('stopped', 'CancellationError') },
      { error: new Error('ResizeObserver loop limit exceeded') },
      'ResizeObserver loop completed with undelivered notifications',
      'Script error.',
      'script error',
      new Error('no diff result available'),
      { reason: new Error('No Diff Result Available') }
    ]
    for (const reason of noise) expect(shelf.capture(reason, 'ctx'), String(reason)).toBe(false)
    expect(shelf.visible).toBe(false)
    expect(shelf.lastError).toBeNull()
    expect(logError).not.toHaveBeenCalled()
  })

  it('reads a script error only as the whole message', () => {
    const shelf = errorShelf()
    expect(shelf.capture('Script error. at line 4', 'ctx')).toBe(true)
    expect(shelf.capture('A Script error.', 'ctx')).toBe(true)
  })

  it('reads the noise in the name as well as the message', () => {
    expect(errorShelf().capture(errorNamed('boom', 'CancellationError'))).toBe(false)
  })
})

describe('what the store records', () => {
  it('forwards an Error to the local log and raises the dialog', () => {
    const shelf = errorShelf()
    const error = new Error('kaboom')
    expect(shelf.capture(error, 'window.error')).toBe(true)
    expect(shelf.visible).toBe(true)
    expect(shelf.lastError?.message).toBe('kaboom')
    expect(logError).toHaveBeenCalledWith({
      message: 'kaboom',
      stack: error.stack,
      context: 'window.error'
    })
  })

  it('names an Error with no message by its kind', () => {
    const shelf = errorShelf()
    shelf.capture(new TypeError(''), 'ctx')
    expect(shelf.lastError?.message).toBe('TypeError')
  })

  it('records a plain string with no stack', () => {
    const shelf = errorShelf()
    shelf.capture('bare string', 'window.error')
    expect(logError).toHaveBeenCalledWith({ message: 'bare string', context: 'window.error' })
    expect(shelf.lastError?.message).toBe('bare string')
  })

  it('unwraps a rejection or an error event to what it carries', () => {
    const shelf = errorShelf()
    const rejected = new Error('rejected')
    shelf.capture({ reason: rejected }, 'unhandledrejection')
    expect(logError).toHaveBeenLastCalledWith({
      message: 'rejected',
      stack: rejected.stack,
      context: 'unhandledrejection'
    })
    shelf.capture({ error: { message: 'from the event', stack: 'at x' } }, 'window.error')
    expect(logError).toHaveBeenLastCalledWith({
      message: 'from the event',
      stack: 'at x',
      context: 'window.error'
    })
  })

  it('writes a reason with no message as text', () => {
    const shelf = errorShelf()
    shelf.capture({ reason: 42 }, 'ctx')
    expect(shelf.lastError?.message).toBe('42')
    shelf.capture({ reason: { code: 'E1' } }, 'ctx2')
    expect(shelf.lastError?.message).toBe('[object Object]')
  })

  it('says the error is unknown when there is nothing to say', () => {
    const shelf = errorShelf()
    shelf.capture(undefined)
    expect(shelf.lastError?.message).toBe(t('errorNotices.unknownError'))
    expect(logError).toHaveBeenCalledWith({
      message: t('errorNotices.unknownError'),
      stack: undefined,
      context: ''
    })
  })

  it('stamps the error with the time it came in', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-13T10:00:00Z'))
    const shelf = errorShelf()
    shelf.capture(new Error('late'), 'ctx')
    expect(shelf.lastError).toEqual({ message: 'late', when: Date.parse('2026-12-13T10:00:00Z') })
  })

  it('dismissing hides the dialog and keeps the last error', () => {
    const shelf = errorShelf()
    shelf.capture(new Error('kept'), 'ctx')
    shelf.dismiss()
    expect(shelf.visible).toBe(false)
    expect(shelf.lastError?.message).toBe('kept')
  })

  it('keeps one dialog up while errors keep coming, showing the latest', () => {
    const shelf = errorShelf()
    shelf.capture(new Error('one'), 'ctx')
    shelf.capture(new Error('two'), 'ctx')
    expect(shelf.visible).toBe(true)
    expect(shelf.lastError?.message).toBe('two')
    expect(logError).toHaveBeenCalledTimes(2)
  })
})

describe('repeats', () => {
  it('drops an identical repeat inside three seconds: no log, no re-raise', () => {
    vi.useFakeTimers()
    const shelf = errorShelf()
    shelf.capture(new Error('same'), 'ctx')
    shelf.dismiss()
    vi.advanceTimersByTime(2999)
    expect(shelf.capture(new Error('same'), 'ctx')).toBe(true)
    expect(logError).toHaveBeenCalledTimes(1)
    expect(shelf.visible).toBe(false)
  })

  it('records the same error again once three seconds have passed', () => {
    vi.useFakeTimers()
    const shelf = errorShelf()
    shelf.capture(new Error('same'), 'ctx')
    shelf.dismiss()
    vi.advanceTimersByTime(3000)
    shelf.capture(new Error('same'), 'ctx')
    expect(logError).toHaveBeenCalledTimes(2)
    expect(shelf.visible).toBe(true)
  })

  it('tells a repeat apart by its context as well as its message', () => {
    const shelf = errorShelf()
    shelf.capture(new Error('same'), 'one')
    shelf.capture(new Error('same'), 'two')
    expect(logError).toHaveBeenCalledTimes(2)
  })

  it('measures the window from the last recorded one, not the first', () => {
    vi.useFakeTimers()
    const shelf = errorShelf()
    shelf.capture(new Error('a'), 'ctx')
    vi.advanceTimersByTime(2000)
    shelf.capture(new Error('b'), 'ctx')
    vi.advanceTimersByTime(2000)
    shelf.capture(new Error('b'), 'ctx')
    expect(logError).toHaveBeenCalledTimes(2)
  })
})

describe('a log that cannot be written', () => {
  it('still raises the dialog when the bridge has no log', () => {
    Reflect.set(window, 'api', {})
    const shelf = errorShelf()
    expect(() => shelf.capture(new Error('x'))).not.toThrow()
    expect(shelf.visible).toBe(true)
  })

  it('still raises the dialog when there is no bridge at all', () => {
    Reflect.deleteProperty(window, 'api')
    const shelf = errorShelf()
    expect(shelf.capture(new Error('x'))).toBe(true)
    expect(shelf.visible).toBe(true)
  })

  it('swallows a log that throws', () => {
    Reflect.set(window, 'api', {
      logError: (): never => {
        throw new Error('disk full')
      }
    })
    const shelf = errorShelf()
    expect(shelf.capture(new Error('x'), 'ctx')).toBe(true)
    expect(shelf.lastError?.message).toBe('x')
    expect(shelf.visible).toBe(true)
  })
})
