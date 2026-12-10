const LETTERS = 26
const CODE_BEFORE_A = 64

// "B12" is column 1. A reference with no capital-letter prefix names no column: -1.
export function columnIndexOf(reference: string): number {
  const [letters = ''] = /^[A-Z]*/.exec(reference) ?? []
  let column = 0
  for (const letter of letters) column = column * LETTERS + letter.charCodeAt(0) - CODE_BEFORE_A
  return column - 1
}
