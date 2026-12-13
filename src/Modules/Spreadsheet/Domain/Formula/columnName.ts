const LETTERS = 26
const CODE_OF_A = 65

// 0 is A, 25 is Z, 26 is AA: bijective base 26.
export function columnName(index: number): string {
  let name = ''
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / LETTERS)) {
    name = String.fromCodePoint(CODE_OF_A + ((rest - 1) % LETTERS)) + name
  }
  return name
}
