export type Rgb = readonly [number, number, number]
export type Paint = readonly [number, number, number, number?]

export const TRANSPARENT: Paint = [0, 0, 0, 0]

export const clamp = (channel: number): number => Math.max(0, Math.min(255, channel))

export function parseHex(hex: string): Rgb {
  const digits = hex.replace('#', '').trim()
  const full = digits.length === 3 ? digits.replace(/(.)/g, '$1$1') : digits
  const byteAt = (offset: number): number => parseInt(full.slice(offset, offset + 2), 16)
  return [byteAt(0), byteAt(2), byteAt(4)]
}

const linearOf = (channel: number): number => {
  const share = channel / 255
  return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
}

export const luminance = ([red, green, blue]: Paint): number =>
  0.2126 * linearOf(red) + 0.7152 * linearOf(green) + 0.0722 * linearOf(blue)

export function contrast(a: Paint, b: Paint): number {
  const [first, second] = [luminance(a), luminance(b)]
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

export const alphaOf = (paint: Paint): number => paint[3] ?? 1

// Premultiplied, per CSS color-mix; two opaque colours reduce to a plain mix.
export function blend(a: Paint, b: Paint, share: number): Paint {
  const [alphaA, alphaB] = [alphaOf(a), alphaOf(b)]
  const alpha = alphaA * share + alphaB * (1 - share)
  if (alpha === 0) return TRANSPARENT
  const channel = (left: number, right: number): number =>
    clamp(Math.round((left * alphaA * share + right * alphaB * (1 - share)) / alpha))
  const rgb: Rgb = [channel(a[0], b[0]), channel(a[1], b[1]), channel(a[2], b[2])]
  return alpha === 1 ? rgb : [...rgb, alpha]
}

export function flattenOnto(ink: Paint, ground: Paint): Rgb {
  const alpha = alphaOf(ink)
  if (alpha === 1) return [ink[0], ink[1], ink[2]]
  const channel = (top: number, under: number): number =>
    clamp(Math.round(top * alpha + under * (1 - alpha)))
  return [channel(ink[0], ground[0]), channel(ink[1], ground[1]), channel(ink[2], ground[2])]
}
