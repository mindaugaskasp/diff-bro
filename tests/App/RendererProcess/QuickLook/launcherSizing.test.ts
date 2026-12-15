import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { launcherSizing } from '../../../../src/App/RendererProcess/QuickLook/launcherSizing'

const fitted: unknown[] = []

beforeEach(() => {
  Reflect.set(window, 'api', {
    quickLookFit: async (size: unknown): Promise<null> => {
      fitted.push(size)
      return Promise.resolve(null)
    }
  })
})

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
  fitted.length = 0
})

describe('how compact the launcher starts', () => {
  it('starts compact unless Settings turned it off', () => {
    const sizing = launcherSizing()
    expect(sizing.isCompact()).toBe(true)
    localStorage.setItem('diffbro.settings', JSON.stringify({ quickLookCompact: true }))
    expect(sizing.isCompact()).toBe(true)
    localStorage.setItem('diffbro.settings', JSON.stringify({ quickLookCompact: false }))
    expect(sizing.isCompact()).toBe(false)
  })
})

describe('the launcher over a window larger than its card', () => {
  it('takes the full card as the window less its gutter all round', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(800)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(520)
    expect(launcherSizing().fullSize()).toEqual({ width: 760, height: 480 })
  })

  it('never asks main to resize the window', () => {
    launcherSizing().fit({ width: 640, height: 70 })
    expect(fitted).toEqual([])
  })
})

describe('the launcher in a window resized to its card', () => {
  beforeEach(() => {
    history.replaceState(null, '', '#native')
  })

  it('takes the full card from the display that holds it', () => {
    vi.spyOn(window.screen, 'availWidth', 'get').mockReturnValue(600)
    vi.spyOn(window.screen, 'availHeight', 'get').mockReturnValue(1200)
    expect(launcherSizing().fullSize()).toEqual({ width: 520, height: 480 })
  })

  it('asks main to fit the window to each new size', () => {
    launcherSizing().fit({ width: 640, height: 70 })
    expect(fitted).toEqual([{ width: 640, height: 70 }])
  })
})
