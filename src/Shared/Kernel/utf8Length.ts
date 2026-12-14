const TWO_BYTES = 0x80
const THREE_BYTES = 0x8_00

// A surrogate pair is the one character for-of hands over as two units.
function widthOf(char: string): number {
  if (char.length > 1) return 4
  const unit = char.charCodeAt(0)
  if (unit < TWO_BYTES) return 1
  return unit < THREE_BYTES ? 2 : 3
}

// How many bytes a text takes as UTF-8, counted here because the layers that
// hold rules have no platform to ask. A lone surrogate counts as the three bytes it is written as.
export function utf8Length(text: string): number {
  let bytes = 0
  for (const char of text) bytes += widthOf(char)
  return bytes
}
