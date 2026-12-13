import { afterEach, describe, expect, it, vi } from 'vitest'
import { type RainContext, RainField } from '../../../../src/Shared/Ui/Theme/RainField'

interface Painted {
  readonly glyph: string
  readonly top: number
}

const contextOf = (painted: Painted[]): RainContext => ({
  fillStyle: '',
  font: '',
  textBaseline: 'top',
  setTransform: (): void => undefined,
  fillRect: (): void => undefined,
  fillText: (glyph: string, _left: number, top: number): void => {
    painted.push({ glyph, top })
  }
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('a field at a pixel ratio the screen does not give', () => {
  it('is drawn at one', () => {
    vi.stubGlobal('devicePixelRatio', 0)
    const canvas = document.createElement('canvas')
    new RainField(contextOf([]), 11).resize(canvas, { width: 44, height: 22 })
    expect([canvas.width, canvas.height]).toEqual([44, 22])
  })
})

describe('a field sized again to the same width', () => {
  it('keeps its columns where they were', () => {
    const painted: Painted[] = []
    const canvas = document.createElement('canvas')
    const field = new RainField(contextOf(painted), 11)
    field.resize(canvas, { width: 33, height: 33 })
    field.step(1000)
    field.resize(canvas, { width: 33, height: 33 })
    painted.length = 0
    field.step(1000)
    expect(painted).toEqual([])
  })
})

describe('a column that falls past the bottom', () => {
  it('starts again above the top, now and then', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.95)
    const painted: Painted[] = []
    const field = new RainField(contextOf(painted), 11)
    field.resize(document.createElement('canvas'), { width: 11, height: 11 })
    for (const time of [1000, 1050, 1100, 1150, 1200]) field.step(time)
    expect(painted.some((glyph) => glyph.top < 0)).toBe(true)
  })
})

describe('the still field', () => {
  it('scatters glyphs over about half its cells', () => {
    const coins = [0.3, 0.7, 0.3, 0.7]
    vi.spyOn(Math, 'random').mockImplementation(() => coins.shift() ?? 0.7)
    const painted: Painted[] = []
    const field = new RainField(contextOf(painted), 11)
    field.resize(document.createElement('canvas'), { width: 11, height: 44 })
    painted.length = 0
    field.drawStill()
    expect(painted.length).toBeGreaterThan(0)
    expect(painted.length).toBeLessThan(4)
  })
})
