export type Rgb = readonly [number, number, number]

const WHITE: Rgb = [255, 255, 255]

const linear = (channel: number): number =>
  channel / 255 <= 0.03928 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4

const luminanceOf = ([red, green, blue]: Rgb): number =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)

// Chromium resolves color-mix() to `color(srgb 0.2 0.7 0.3)`: 0-1 floats, not 0-255 ints.
export function parseColour(css: string): number[] {
  const numbers = (css.match(/[\d.]+/g) ?? []).map(Number)
  if (!css.trim().startsWith('color(')) return numbers
  return numbers.map((channel, index) => (index < 3 ? channel * 255 : channel))
}

const rgbOf = (colour: readonly number[]): Rgb => [colour[0] ?? 0, colour[1] ?? 0, colour[2] ?? 0]
const alphaOf = (colour: readonly number[]): number => (colour.length > 3 ? (colour[3] ?? 1) : 1)

export const isPainted = (colour: readonly number[]): boolean =>
  colour.length >= 3 && (colour.length < 4 || alphaOf(colour) > 0)

const isOpaque = (colour: readonly number[]): boolean => colour.length < 4 || alphaOf(colour) > 0.99

export function composite(fore: readonly number[], back: Rgb): Rgb {
  const alpha = alphaOf(fore)
  const [red, green, blue] = rgbOf(fore)
  return [
    red * alpha + back[0] * (1 - alpha),
    green * alpha + back[1] * (1 - alpha),
    blue * alpha + back[2] * (1 - alpha)
  ]
}

export function contrastRatio(first: Rgb, second: Rgb): number {
  const high = Math.max(luminanceOf(first), luminanceOf(second))
  const low = Math.min(luminanceOf(first), luminanceOf(second))
  return Number(((high + 0.05) / (low + 0.05)).toFixed(2))
}

// Composited from the nearest painted layer outwards, down to the first opaque one.
export function groundOf(backgrounds: readonly string[]): Rgb {
  const layers: number[][] = []
  for (const background of backgrounds) {
    const colour = parseColour(background)
    if (!isPainted(colour)) continue
    if (isOpaque(colour))
      return layers.reduce<Rgb>((under, layer) => composite(layer, under), rgbOf(colour))
    layers.push(colour)
  }
  return layers.reduce<Rgb>((under, layer) => composite(layer, under), WHITE)
}
