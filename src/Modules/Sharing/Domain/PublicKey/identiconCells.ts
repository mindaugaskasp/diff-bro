const HEX_DIGIT = /[0-9a-f]/g
const HALF_COLUMNS = 3
const ROWS = [0, 1, 2, 3, 4]
const CENTRE = 12

function bitsOf(fingerprint: string | null | undefined): string[] {
  const digits = (fingerprint ?? '').toLowerCase().match(HEX_DIGIT) ?? []
  return digits.flatMap((digit) =>
    Array.from(Number.parseInt(digit, 16).toString(2).padStart(4, '0'))
  )
}

// A fingerprint as twenty-five cells, row by row, mirrored left to right. It
// is for recognising a key, never for checking one: the fingerprint is what
// gets compared. Never blank and never solid.
export function identiconCells(fingerprint: string | null | undefined): boolean[] {
  const bits = bitsOf(fingerprint)
  const isOn = (index: number): boolean => bits.length > 0 && bits[index % bits.length] === '1'
  const cells = ROWS.flatMap((row) => {
    const half = [0, 1, 2].map((column) => isOn(row * HALF_COLUMNS + column))
    return [...half, half[1] === true, half[0] === true]
  })
  const filled = cells.filter(Boolean).length
  const isUniform = filled === 0 || filled === cells.length
  return cells.map((isFilled, index) => (isUniform && index === CENTRE ? !isFilled : isFilled))
}
