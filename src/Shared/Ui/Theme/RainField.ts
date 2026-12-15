const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<>*+=/#'
const DARK = 'rgba(2,10,4,'
export const STEPS_PER_SECOND = 30
// The trail was tuned at 120 steps a second: fewer steps each fade deeper, so it lasts as long.
const TUNED_STEPS_PER_SECOND = 120
const TUNED_FADE = 0.035
const FADE =
  Math.round((1 - (1 - TUNED_FADE) ** (TUNED_STEPS_PER_SECOND / STEPS_PER_SECOND)) * 1000) / 1000

const randomBelow = (size: number): number => Math.floor(Math.random() * size)
const glyph = (): string => GLYPHS.charAt(randomBelow(GLYPHS.length))

// The ground at a given opacity, from its hex colour.
const fadeOf = (hex: string, alpha: number): string => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match?.[1]) return `${DARK}${String(alpha)})`
  const rgb = Number.parseInt(match[1], 16)
  return `rgba(${[(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, alpha].join(',')})`
}

// What the field draws with: a canvas's 2D context, or anything that
// paints the same way.
export type RainContext = Pick<
  CanvasRenderingContext2D,
  'setTransform' | 'fillRect' | 'fillText' | 'fillStyle' | 'font' | 'textBaseline'
>

interface Column {
  head: number
  speed: number
  lastCell: number
  headGlyph: string
}

// The Matrix theme's falling glyphs: each column's head steps down at its
// own speed, and a translucent wash fades the trail in place. No katakana:
// they tofu on fonts that lack them.
export class RainField {
  private columns: Column[] = []
  private readonly width = 0
  private readonly height = 0
  private last = 0
  private colours = { green: '#00ff41', bright: '#c6ffd2', fade: `${DARK}${String(FADE)})` }

  public constructor(
    private readonly context: RainContext,
    private readonly font: number
  ) {}

  public takePalette(style: CSSStyleDeclaration): void {
    const { green, bright } = this.colours
    this.colours = {
      green: style.getPropertyValue('--accent').trim() || green,
      bright: style.getPropertyValue('--text').trim() || bright,
      fade: fadeOf(style.getPropertyValue('--bg'), FADE)
    }
  }

  public resize(canvas: HTMLCanvasElement, area: { width: number; height: number }): void {
    const ratio = window.devicePixelRatio || 1
    Object.assign(this, { width: area.width, height: area.height })
    Object.assign(canvas, {
      width: Math.max(1, Math.round(area.width * ratio)),
      height: Math.max(1, Math.round(area.height * ratio))
    })
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0)
    Object.assign(this.context, {
      font: `${String(this.font)}px Menlo, Consolas, monospace`,
      textBaseline: 'top'
    })
    const count = Math.max(1, Math.ceil(area.width / this.font))
    if (count !== this.columns.length)
      this.columns = Array.from({ length: count }, () => this.freshColumn())
  }

  public step(time: number): void {
    const seconds = this.last ? Math.min(0.05, (time - this.last) / 1000) : 0
    this.last = time
    this.paint(this.colours.fade, () => {
      this.context.fillRect(0, 0, this.width, this.height)
    })
    for (const [place, column] of this.columns.entries()) {
      this.fall(column, place, seconds)
    }
  }

  public drawStill(): void {
    this.paint(this.colours.fade.replace(/[\d.]+\)$/, '1)'), () => {
      this.context.fillRect(0, 0, this.width, this.height)
    })
    this.paint(this.colours.green, () => {
      for (const place of this.columns.keys()) this.scatter(place)
    })
  }

  private scatter(place: number): void {
    for (let top = 0; top < this.height; top += this.font) {
      if (Math.random() < 0.5) this.context.fillText(glyph(), place * this.font, top)
    }
  }

  private freshColumn(): Column {
    return {
      head: randomBelow(Math.ceil(this.height / this.font) + 1),
      speed: 4 + Math.random() * 7,
      lastCell: -1,
      headGlyph: ''
    }
  }

  private paint(fill: string, draw: () => void): void {
    this.context.fillStyle = fill
    draw()
  }

  // The old head drops back to green, the new one leads bright; a column
  // wraps well above the top, so it stays dark a beat before the next
  // stream falls in.
  private fall(column: Column, place: number, seconds: number): void {
    Object.assign(column, { head: column.head + column.speed * seconds })
    const cell = Math.floor(column.head)
    if (cell === column.lastCell) return
    const left = place * this.font
    if (column.lastCell >= 0) {
      this.paint(this.colours.green, () => {
        this.context.fillText(column.headGlyph, left, column.lastCell * this.font)
      })
    }
    Object.assign(column, { lastCell: cell, headGlyph: glyph() })
    this.paint(this.colours.bright, () => {
      this.context.fillText(column.headGlyph, left, cell * this.font)
    })
    const rows = Math.ceil(this.height / this.font)
    if (cell > rows && Math.random() > 0.9) Object.assign(column, { head: -randomBelow(rows * 3) })
  }
}
