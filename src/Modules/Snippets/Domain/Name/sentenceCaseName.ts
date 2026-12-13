// The first character upper-cased and the rest left exactly as written: an
// acronym or a camelCase tail must survive, which title-casing would
// destroy. Split by code point, so an astral first character is not cut in
// half.
export function sentenceCaseName(name: string | null | undefined): string {
  const [first, ...rest] = Array.from(name ?? '')
  return first === undefined ? '' : first.toLocaleUpperCase() + rest.join('')
}
