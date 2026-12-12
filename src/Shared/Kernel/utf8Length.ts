const TWO_BYTES = 0x80
const THREE_BYTES = 0x8_00
const FOUR_BYTES = 0x1_00_00

function widthOf(point: number): number {
  if (point < TWO_BYTES) return 1
  if (point < THREE_BYTES) return 2
  return point < FOUR_BYTES ? 3 : 4
}

// How many bytes a text takes as UTF-8, counted here because the layers that
// hold rules have no platform to ask. A lone surrogate counts as the three bytes it is written as.
export function utf8Length(text: string): number {
  let bytes = 0
  for (const char of text) bytes += widthOf(char.codePointAt(0) ?? 0)
  return bytes
}
