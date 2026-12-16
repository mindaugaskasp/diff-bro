import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useMatrixRain } from '../../../../src/Shared/Ui/Theme/useMatrixRain'
import { mountedIn } from '../mountedIn'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('a canvas that hands out no context', () => {
  it('draws nothing and goes away quietly', () => {
    vi.useFakeTimers()
    const frames = vi.fn()
    vi.stubGlobal('requestAnimationFrame', frames)
    const canvas = document.createElement('canvas')
    document.createElement('div').append(canvas)
    Object.defineProperty(canvas, 'getContext', { ['value']: () => null })
    const { unmount } = mountedIn(() => {
      useMatrixRain(ref(canvas), { fill: false })
      return true
    })
    unmount()
    expect(frames).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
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

interface Rain {
  readonly frames: FrameRequestCallback[]
  readonly painted: { rects: number; glyphs: number }
  readonly resize: () => void
  readonly showOnScreen: (isOnScreen: boolean) => void
  readonly reduceMotion: (isReduced: boolean) => void
  readonly unmount: () => void
}

function motionQueryStub(): (isReduced: boolean) => void {
  const listeners = new Set<() => void>()
  const query = {
    matches: false,
    addEventListener: (_type: string, listener: () => void): void => void listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void): void =>
      void listeners.delete(listener)
  }
  vi.stubGlobal('matchMedia', () => query)
  return (isReduced): void => {
    query.matches = isReduced
    for (const listener of listeners) listener()
  }
}

function rain({ isAskable = true } = {}): Rain {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const watchers = { resize: (): void => undefined, sight: (_entries: object[]): void => undefined }
  vi.stubGlobal('ResizeObserver', function observerOf(resized: () => void): object {
    watchers.resize = resized
    return { observe: (): void => undefined, disconnect: (): void => undefined }
  })
  vi.stubGlobal(
    'IntersectionObserver',
    function sightOf(seen: (entries: object[]) => void): object {
      watchers.sight = seen
      return { observe: (): void => undefined, disconnect: (): void => undefined }
    }
  )
  const frames: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
  vi.stubGlobal('cancelAnimationFrame', () => undefined)
  const reduce = isAskable ? motionQueryStub() : null
  const painted = { rects: 0, glyphs: 0 }
  const canvas = document.createElement('canvas')
  document.createElement('div').append(canvas)
  const context = {
    setTransform: (): void => undefined,
    fillRect: (): void => void (painted.rects += 1),
    fillText: (): void => void (painted.glyphs += 1)
  }
  Object.defineProperty(canvas, 'getContext', { ['value']: () => context })
  const { unmount } = mountedIn(() => {
    useMatrixRain(ref(canvas), { fill: false })
    return true
  })
  return {
    frames,
    painted,
    resize: (): void => {
      watchers.resize()
    },
    showOnScreen: (isOnScreen): void => {
      watchers.sight([{ isIntersecting: isOnScreen }])
    },
    reduceMotion: (isReduced): void => {
      reduce?.(isReduced)
    },
    unmount
  }
}

// Runs the frame the beat asked for, then lets a second of beats go by.
function framesInASecond(field: Rain): number {
  field.frames.at(-1)?.(performance.now())
  const before = field.frames.length
  vi.advanceTimersByTime(1000)
  return field.frames.length - before
}

function setHidden(isHidden: boolean): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (isHidden ? 'hidden' : 'visible')
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('a field in motion', () => {
  it('steps once a beat, thirty times a second', () => {
    const field = rain()
    expect(framesInASecond(field)).toBe(1)
    field.frames.at(-1)?.(performance.now())
    vi.advanceTimersByTime(1000)
    expect(field.frames.length).toBeGreaterThanOrEqual(3)
    field.unmount()
  })

  it('falls in a window that cannot be asked about motion', () => {
    const field = rain({ isAskable: false })
    expect(field.frames).toHaveLength(1)
    field.unmount()
  })

  it('keeps falling when resized, rather than painting a still field', () => {
    const field = rain()
    field.resize()
    expect(field.painted).toEqual({ rects: 0, glyphs: 0 })
    field.unmount()
  })
})

describe('a field nobody can see', () => {
  it('stops in a hidden window and falls again when it shows', () => {
    const field = rain()
    setHidden(true)
    expect(framesInASecond(field)).toBe(0)
    setHidden(false)
    expect(field.frames.length).toBeGreaterThan(1)
    field.unmount()
  })

  it('stops in a window that lost focus and falls again with it', () => {
    const field = rain()
    window.dispatchEvent(new Event('blur'))
    expect(framesInASecond(field)).toBe(0)
    window.dispatchEvent(new Event('focus'))
    expect(framesInASecond(field)).toBeGreaterThan(0)
    field.unmount()
  })

  it('stops off screen and falls again on it', () => {
    const field = rain()
    field.showOnScreen(false)
    expect(framesInASecond(field)).toBe(0)
    field.showOnScreen(true)
    expect(framesInASecond(field)).toBeGreaterThan(0)
    field.unmount()
  })

  it('paints a still field when resized while stopped, so the canvas is not left blank', () => {
    const field = rain()
    field.showOnScreen(false)
    field.resize()
    expect(field.painted.rects).toBe(1)
    field.unmount()
  })
})

describe('reduced motion, changed while it runs', () => {
  it('stills the field at once and lets it fall again when lifted', () => {
    const field = rain()
    field.reduceMotion(true)
    expect(field.painted.rects).toBe(1)
    expect(framesInASecond(field)).toBe(0)
    field.reduceMotion(false)
    expect(framesInASecond(field)).toBeGreaterThan(0)
    field.unmount()
  })

  it('does not repaint a still field for a pause that changes nothing', () => {
    const field = rain()
    field.reduceMotion(true)
    window.dispatchEvent(new Event('blur'))
    expect(field.painted.rects).toBe(1)
    field.unmount()
  })
})

describe('a field taken away', () => {
  it('no longer answers the window, the document or the motion setting', () => {
    const field = rain()
    field.unmount()
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('focus'))
    setHidden(false)
    field.reduceMotion(true)
    vi.advanceTimersByTime(1000)
    expect([field.frames.length, field.painted.rects]).toEqual([1, 0])
  })
})
