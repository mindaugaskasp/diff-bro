import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Pinia, createPinia } from 'pinia'
import { type AppConfig, errorShelf, installErrorHandlers } from './errorsSubject'

let pinia: Pinia
let app: AppConfig
let logError: ReturnType<typeof vi.fn>
const installed: [string, EventListenerOrEventListenerObject][] = []

beforeEach(() => {
  pinia = createPinia()
  app = { config: {} }
  logError = vi.fn()
  Reflect.set(window, 'api', { logError })
  const listen = vi.spyOn(window, 'addEventListener')
  installErrorHandlers(app, pinia)
  for (const [type, listener] of listen.mock.calls) installed.push([type, listener])
  listen.mockRestore()
})
afterEach(() => {
  for (const [type, listener] of installed.splice(0)) window.removeEventListener(type, listener)
  Reflect.deleteProperty(window, 'api')
})

const rejection = (reason: unknown): Event => {
  const event = new Event('unhandledrejection', { cancelable: true })
  Reflect.set(event, 'reason', reason)
  return event
}

describe('the handlers a window installs', () => {
  it('records an error Vue caught, with the hook it came from', () => {
    app.config.errorHandler?.(new Error('render broke'), null, 'render function')
    expect(errorShelf(pinia).lastError?.message).toBe('render broke')
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'render broke', context: 'vue: render function' })
    )
  })

  it('records an uncaught error by what it threw', () => {
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('thrown'), message: 'other' }))
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'thrown', context: 'window.error' })
    )
  })

  it('records an uncaught error by its message when it threw nothing', () => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'only words' }))
    expect(logError).toHaveBeenCalledWith({ message: 'only words', context: 'window.error' })
  })

  it('records nothing for an error event that carries neither', () => {
    window.dispatchEvent(new ErrorEvent('error'))
    expect(logError).not.toHaveBeenCalled()
    expect(errorShelf(pinia).visible).toBe(false)
  })

  it('records an unhandled rejection and leaves it reported', () => {
    const event = rejection(new Error('promise broke'))
    window.dispatchEvent(event)
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'promise broke', context: 'unhandledrejection' })
    )
    expect(event.defaultPrevented).toBe(false)
  })

  it('stops a rejection the store calls noise', () => {
    const event = rejection(new Error('Canceled'))
    window.dispatchEvent(event)
    expect(logError).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })

  it('records into the store of the window it was installed with', () => {
    app.config.errorHandler?.(new Error('mine'), null, 'setup')
    expect(errorShelf(pinia).visible).toBe(true)
    expect(errorShelf(createPinia()).visible).toBe(false)
  })
})
