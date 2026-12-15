// jsdom draws nothing, so the canvas hands out a context that records what is
// painted, and the frame clock, the resize observer, the theme's colours and the
// random glyphs are all stated by the test.
import { type Mock, afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mountWith } from './harness'
import { useMatrixRain } from './subject'

interface Painted {
  glyph: string
  point: number[]
  fillStyle: string
}

interface FakeContext {
  fillStyle: string
  font: string
  textBaseline: string
  transforms: number[][]
  rects: { fillStyle: string; box: number[] }[]
  texts: Painted[]
  setTransform: (...matrix: number[]) => void
  fillRect: (...box: number[]) => void
  fillText: (glyph: string, ...point: number[]) => void
}

interface Observer {
  observed: Element[]
  disconnects: number
  resize: () => void
}

interface Stage {
  canvas: HTMLCanvasElement
  parent: HTMLElement
  context: FakeContext
  frames: FrameRequestCallback[]
  cancelled: Mock<(id: number) => void>
  observer: Observer
  unmount: () => void
}

interface StageOptions {
  width?: number
  height?: number
  isFill?: boolean
  isReduced?: boolean
  palette?: Record<string, string>
}

const STEP_MS = 1000 / 30
const THEME = { '--accent': '#11aa11', '--text': '#eeffee', '--bg': '#102030' }
const FONT_TAIL = 'px Menlo, Consolas, monospace'

function fakeContext(): FakeContext {
  const context: FakeContext = {
    fillStyle: '',
    font: '',
    textBaseline: '',
    transforms: [],
    rects: [],
    texts: [],
    setTransform: (...matrix) => {
      context.transforms.push(matrix)
    },
    fillRect: (...box) => {
      context.rects.push({ fillStyle: context.fillStyle, box })
    },
    fillText: (glyph, ...point) => {
      context.texts.push({ glyph, point, fillStyle: context.fillStyle })
    }
  }
  return context
}

function stubObserver(): Observer {
  const observer: Observer = { observed: [], disconnects: 0, resize: (): void => undefined }
  vi.stubGlobal('ResizeObserver', function observerOf(onResize: () => void): object {
    observer.resize = onResize
    return {
      observe: (element: Element): void => void observer.observed.push(element),
      disconnect: (): void => {
        observer.disconnects += 1
      }
    }
  })
  vi.stubGlobal('IntersectionObserver', function sightOf(): object {
    return { observe: (): void => undefined, disconnect: (): void => undefined }
  })
  return observer
}

function stubFrames(): { frames: FrameRequestCallback[]; cancelled: Mock<(id: number) => void> } {
  const frames: FrameRequestCallback[] = []
  const cancelled = vi.fn<(id: number) => void>()
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback): number =>
    frames.push(frame)
  )
  vi.stubGlobal('cancelAnimationFrame', cancelled)
  return { frames, cancelled }
}

function stubWindow({ isReduced = false, palette = THEME }: StageOptions): void {
  vi.stubGlobal('getComputedStyle', () => ({
    ['getPropertyValue']: (property: string): string => palette[property] ?? ''
  }))
  if (isReduced)
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined
    }))
  vi.stubGlobal('devicePixelRatio', 2)
  vi.spyOn(Math, 'random').mockReturnValue(0)
}

function sizedParent(width: number, height: number): HTMLElement {
  const parent = document.createElement('div')
  Object.defineProperty(parent, 'clientWidth', { configurable: true, get: () => width })
  Object.defineProperty(parent, 'clientHeight', { configurable: true, get: () => height })
  document.body.append(parent)
  return parent
}

function stage(options: StageOptions = {}): Stage {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  stubWindow(options)
  const observer = stubObserver()
  const clock = stubFrames()
  const parent = sizedParent(options.width ?? 32, options.height ?? 32)
  const canvas = document.createElement('canvas')
  parent.append(canvas)
  const context = fakeContext()
  Object.defineProperty(canvas, 'getContext', { ['value']: () => context })
  const unmount = mountWith(() => {
    useMatrixRain(ref(canvas), { fill: options.isFill ?? true })
  })
  return { canvas, parent, context, observer, unmount, ...clock }
}

// The beat asks for a frame; the clock runs the last one asked for.
const runFrame = (rain: Stage, time: number): void => {
  vi.advanceTimersByTime(STEP_MS)
  rain.frames.at(-1)?.(time)
}

const mounted = { unmount: (): void => undefined }
const mountRain = (options?: StageOptions): Stage => {
  const rain = stage(options)
  mounted.unmount = rain.unmount
  return rain
}

afterEach(() => {
  mounted.unmount()
  mounted.unmount = (): void => undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('useMatrixRain — the canvas', () => {
  it('sizes the canvas to its parent at the screen’s pixel ratio', () => {
    const rain = mountRain({ width: 64, height: 40 })
    expect([rain.canvas.width, rain.canvas.height]).toEqual([128, 80])
    expect(rain.context.transforms).toEqual([[2, 0, 0, 2, 0, 0]])
    expect(rain.context.textBaseline).toBe('top')
  })

  it('draws larger glyphs filling the window than in a corner', () => {
    expect(mountRain({ isFill: true }).context.font).toBe(`16${FONT_TAIL}`)
    mounted.unmount()
    expect(mountRain({ isFill: false }).context.font).toBe(`11${FONT_TAIL}`)
  })

  it('keeps the canvas at least one pixel each way', () => {
    const rain = mountRain({ width: 0, height: 0 })
    expect([rain.canvas.width, rain.canvas.height]).toEqual([1, 1])
  })

  it('watches the parent for a new size', () => {
    const rain = mountRain()
    expect(rain.observer.observed).toEqual([rain.parent])
  })
})

describe('useMatrixRain — the animation', () => {
  it('fades the field, then leads each column with a bright glyph', () => {
    const rain = mountRain({ width: 32, height: 32 })
    runFrame(rain, 1000)
    expect(rain.context.rects).toEqual([{ fillStyle: 'rgba(16,32,48,0.133)', box: [0, 0, 32, 32] }])
    expect(rain.context.texts).toEqual([
      { glyph: '0', point: [0, 0], fillStyle: '#eeffee' },
      { glyph: '0', point: [16, 0], fillStyle: '#eeffee' }
    ])
    expect(rain.frames).toHaveLength(1)
  })

  it('asks for one frame a beat, thirty a second', () => {
    const rain = mountRain()
    runFrame(rain, 1000)
    vi.advanceTimersByTime(1000)
    expect(rain.frames).toHaveLength(2)
    rain.frames.at(-1)?.(2000)
    vi.advanceTimersByTime(1000 - STEP_MS)
    expect(rain.frames).toHaveLength(3)
  })

  it('drops the old head back to green as the column steps down a cell', () => {
    const rain = mountRain({ width: 16, height: 64 })
    runFrame(rain, 1000)
    for (const time of [1050, 1100, 1150, 1200, 1250, 1300]) runFrame(rain, time)
    expect(rain.context.texts).toEqual([
      { glyph: '0', point: [0, 0], fillStyle: '#eeffee' },
      { glyph: '0', point: [0, 0], fillStyle: '#11aa11' },
      { glyph: '0', point: [0, 16], fillStyle: '#eeffee' }
    ])
  })

  it('stops the frames, the beat and the observer when it goes away', () => {
    const rain = mountRain()
    mounted.unmount()
    mounted.unmount = (): void => undefined
    vi.advanceTimersByTime(1000)
    expect(rain.cancelled).toHaveBeenCalledWith(1)
    expect(rain.frames).toHaveLength(1)
    expect(rain.observer.disconnects).toBe(1)
  })

  it('falls back to its own colours where the theme sets none', () => {
    const rain = mountRain({ palette: {} })
    runFrame(rain, 1000)
    expect(rain.context.rects[0]?.fillStyle).toBe('rgba(2,10,4,0.133)')
    expect(rain.context.texts[0]?.fillStyle).toBe('#c6ffd2')
  })

  it('reads a ground that is not six hex digits as its own dark', () => {
    const rain = mountRain({ palette: { ...THEME, '--bg': '#123' } })
    runFrame(rain, 1000)
    expect(rain.context.rects[0]?.fillStyle).toBe('rgba(2,10,4,0.133)')
  })
})

describe('useMatrixRain — reduced motion', () => {
  it('paints a still field on an opaque ground and asks for no frames', () => {
    const rain = mountRain({ width: 32, height: 32, isReduced: true })
    expect(rain.frames).toHaveLength(0)
    expect(rain.context.rects).toEqual([{ fillStyle: 'rgba(16,32,48,1)', box: [0, 0, 32, 32] }])
    expect(rain.context.texts.map((painted) => [painted.point, painted.fillStyle])).toEqual([
      [[0, 0], '#11aa11'],
      [[0, 16], '#11aa11'],
      [[16, 0], '#11aa11'],
      [[16, 16], '#11aa11']
    ])
  })

  it('paints the still field again at the new size', () => {
    const rain = mountRain({ width: 32, height: 32, isReduced: true })
    Object.defineProperty(rain.parent, 'clientWidth', { get: () => 48 })
    rain.observer.resize()
    expect(rain.canvas.width).toBe(96)
    expect(rain.context.rects).toHaveLength(2)
    expect(rain.context.texts).toHaveLength(4 + 6)
  })

  it('paints in its own green where the theme sets none', () => {
    const rain = mountRain({ isReduced: true, palette: {} })
    expect(rain.context.rects[0]?.fillStyle).toBe('rgba(2,10,4,1)')
    expect(rain.context.texts[0]?.fillStyle).toBe('#00ff41')
  })
})
