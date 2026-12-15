import { afterEach, describe, expect, it } from 'vitest'
import { startingLocale } from './errorsSubject'

const storedSettings = (text: string | null): void => {
  Reflect.set(window, 'api', { storeLoad: (name: string) => (name === 'settings' ? text : null) })
}

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
  Reflect.deleteProperty(navigator, 'language')
})

describe('the locale a window starts in', () => {
  it('is the one the settings chose', async () => {
    storedSettings('{"locale":"en-XA"}')
    expect(await startingLocale()).toBe('en-XA')
  })

  it('is the system language when nothing was chosen', async () => {
    storedSettings(null)
    Object.defineProperty(navigator, 'language', { value: 'en-XA', configurable: true })
    expect(await startingLocale()).toBe('en-XA')
  })

  it('is English when the choice is not shipped and the system tag is not either', async () => {
    storedSettings('{"locale":"xx"}')
    Object.defineProperty(navigator, 'language', { value: 'lt-LT', configurable: true })
    expect(await startingLocale()).toBe('en')
  })

  it('reads corrupt settings as no choice', async () => {
    storedSettings('{corrupt')
    Object.defineProperty(navigator, 'language', { value: 'en-XA', configurable: true })
    expect(await startingLocale()).toBe('en-XA')
  })
})
