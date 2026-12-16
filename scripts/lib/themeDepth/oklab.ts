import { type Paint, type Rgb, clamp, parseHex } from './colour.ts'

type Lab = readonly [number, number, number]

const toLinear = (channel: number): number =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
const toGamma = (channel: number): number =>
  channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055

function oklabOf([red, green, blue]: Paint): Lab {
  const [lin0, lin1, lin2] = [toLinear(red / 255), toLinear(green / 255), toLinear(blue / 255)]
  const long = Math.cbrt(0.4122214708 * lin0 + 0.5363325363 * lin1 + 0.0514459929 * lin2)
  const middle = Math.cbrt(0.2119034982 * lin0 + 0.6806995451 * lin1 + 0.1073969566 * lin2)
  const short = Math.cbrt(0.0883024619 * lin0 + 0.2817188376 * lin1 + 0.6299787005 * lin2)
  return [
    0.2104542553 * long + 0.793617785 * middle - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * middle + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * middle - 0.808675766 * short
  ]
}

function srgbOf([lightness, greenRed, blueYellow]: Lab): Lab {
  const long = (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3
  const middle = (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3
  const short = (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3
  return [
    toGamma(4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * short) * 255,
    toGamma(-1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * short) * 255,
    toGamma(-0.0041960863 * long - 0.7034186147 * middle + 1.707614701 * short) * 255
  ]
}

const isInGamut = (rgb: Lab): boolean => rgb.every((channel) => channel >= -0.5 && channel <= 255.5)

// CSS Color 4 gamut mapping: chroma shrinks until the colour fits sRGB.
function gamutChroma(srgbAt: (chroma: number) => Lab, chroma: number): number {
  if (isInGamut(srgbAt(chroma))) return chroma
  let low = 0
  let high = chroma
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2
    if (isInGamut(srgbAt(middle))) low = middle
    else high = middle
  }
  return low
}

export function relight(hex: string, lightness: number): Rgb {
  const [, greenRed, blueYellow] = oklabOf(parseHex(hex))
  const hue = Math.atan2(blueYellow, greenRed)
  const srgbAt = (chroma: number): Lab =>
    srgbOf([lightness, chroma * Math.cos(hue), chroma * Math.sin(hue)])
  const [red, green, blue] = srgbAt(gamutChroma(srgbAt, Math.hypot(greenRed, blueYellow)))
  return [clamp(Math.round(red)), clamp(Math.round(green)), clamp(Math.round(blue))]
}

export function oklabDistance(a: Paint, b: Paint): number {
  const [left, right] = [oklabOf(a), oklabOf(b)]
  return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2])
}
