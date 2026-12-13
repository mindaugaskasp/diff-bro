const RGB = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i
// What the browser gives for a colour mix once it is worked out, each
// channel from nought to one. Every colour of a diff is such a mix.
const SRGB = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i

const CHANNEL_MAX = 255
const HEX_RADIX = 16

const channel = (level: number): string =>
  Math.max(0, Math.min(CHANNEL_MAX, Math.round(level)))
    .toString(HEX_RADIX)
    .padStart(2, '0')

const fromChannels = (found: RegExpExecArray, scale: number): string =>
  `#${found
    .slice(1, 4)
    .map((level) => channel(Number(level) * scale))
    .join('')}`

const doubleDigits = (digits: string): string => digits.replace(/./g, (digit) => digit + digit)

function fromHex(digits: string): string {
  return `#${(digits.length === 3 ? doubleDigits(digits) : digits).toLowerCase()}`
}

// A colour as six hex digits, from any way a browser writes one; null
// for one that cannot be read.
export function hexOf(stated: unknown): string | null {
  const said = (typeof stated === 'string' ? stated : '').trim()
  const hex = HEX.exec(said)?.[1]
  if (hex !== undefined) return fromHex(hex)
  const mixed = SRGB.exec(said)
  if (mixed) return fromChannels(mixed, CHANNEL_MAX)
  const plain = RGB.exec(said)
  return plain ? fromChannels(plain, 1) : null
}
