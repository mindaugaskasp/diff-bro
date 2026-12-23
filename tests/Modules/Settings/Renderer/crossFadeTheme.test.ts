import { afterEach, describe, expect, it, vi } from 'vitest'
import { crossFadeTheme } from '../../../../src/Modules/Settings/Renderer/crossFadeTheme'

interface Started {
  readonly update: () => Promise<void>
  readonly finish: () => void
  readonly fail: () => void
}

function stubFades(): Started[] {
  const started: Started[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    value: (update: () => Promise<void>) => {
      const ending = { finish: (): void => undefined, fail: (): void => undefined }
      const finished = new Promise<void>((resolve, reject) => {
        ending.finish = resolve
        ending.fail = (): void => {
          reject(new Error('skipped'))
        }
      })
      const ready = finished.then(() => undefined)
      started.push({ update, ...ending })
      return { finished, ready }
    }
  })
  return started
}

const isSwitching = (): boolean => document.body.hasAttribute('data-theme-switching')
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition')
  delete document.documentElement.dataset['theme']
  document.body.removeAttribute('data-theme-switching')
  vi.unstubAllGlobals()
})

describe('crossFadeTheme', () => {
  it('shows the theme at once where the page cannot cross-fade', () => {
    document.documentElement.dataset['theme'] = 'light'
    const show = vi.fn()
    crossFadeTheme('dark', show)
    expect(show).toHaveBeenCalledOnce()
  })

  it('shows the first theme at once, with nothing to fade from', () => {
    const started = stubFades()
    const show = vi.fn()
    crossFadeTheme('dark', show)
    expect([show.mock.calls.length, started.length]).toEqual([1, 0])
  })

  it('does not fade to the theme already shown', () => {
    const started = stubFades()
    document.documentElement.dataset['theme'] = 'dark'
    crossFadeTheme('dark', vi.fn())
    expect(started).toEqual([])
  })

  it('does not fade where motion is reduced', () => {
    const started = stubFades()
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    document.documentElement.dataset['theme'] = 'light'
    const show = vi.fn()
    crossFadeTheme('dark', show)
    expect([show.mock.calls.length, started.length]).toEqual([1, 0])
  })

  it('shows the theme inside one fade, with every transition held until it ends', async () => {
    const started = stubFades()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    document.documentElement.dataset['theme'] = 'light'
    const show = vi.fn(() => {
      expect(isSwitching()).toBe(true)
    })
    crossFadeTheme('dark', show)
    expect(show).not.toHaveBeenCalled()
    await started[0]?.update()
    expect(show).toHaveBeenCalledOnce()
    started[0]?.finish()
    await settle()
    expect(isSwitching()).toBe(false)
  })

  it('keeps the hold for a second fade that overtook the first', async () => {
    const started = stubFades()
    document.documentElement.dataset['theme'] = 'light'
    crossFadeTheme('dark', vi.fn())
    crossFadeTheme('nord', vi.fn())
    await started[1]?.update()
    started[0]?.fail()
    await settle()
    expect(isSwitching()).toBe(true)
    started[1]?.finish()
    await settle()
    expect(isSwitching()).toBe(false)
  })
})
