import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useMatrixRain } from '../../../../src/Shared/Ui/Theme/useMatrixRain'
import { mountedIn } from '../mountedIn'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('a canvas that hands out no context', () => {
  it('draws nothing and goes away quietly', () => {
    const canvas = document.createElement('canvas')
    document.createElement('div').append(canvas)
    Object.defineProperty(canvas, 'getContext', { ['value']: () => null })
    const { unmount } = mountedIn(() => {
      useMatrixRain(ref(canvas), { fill: false })
      return true
    })
    expect(() => {
      unmount()
    }).not.toThrow()
  })
})

describe('no canvas yet', () => {
  it('starts nothing', () => {
    const frames = vi.fn()
    vi.stubGlobal('requestAnimationFrame', frames)
    const { unmount } = mountedIn(() => {
      useMatrixRain(ref(null), { fill: true })
      return true
    })
    unmount()
    expect(frames).not.toHaveBeenCalled()
  })
})

describe('a field in motion, resized', () => {
  it('keeps falling rather than painting a still field', () => {
    const onResize: (() => void)[] = []
    vi.stubGlobal('ResizeObserver', function observerOf(resized: () => void): object {
      onResize.push(resized)
      return { observe: (): void => undefined, disconnect: (): void => undefined }
    })
    vi.stubGlobal('requestAnimationFrame', () => 1)
    const canvas = document.createElement('canvas')
    document.createElement('div').append(canvas)
    const fills: string[] = []
    const context = {
      setTransform: vi.fn(),
      fillRect: vi.fn(),
      fillText: (glyph: string): number => fills.push(glyph)
    }
    Object.defineProperty(canvas, 'getContext', { ['value']: () => context })
    const { unmount } = mountedIn(() => {
      useMatrixRain(ref(canvas), { fill: false })
      return true
    })
    for (const resized of onResize) resized()
    unmount()
    expect(fills).toEqual([])
  })
})
