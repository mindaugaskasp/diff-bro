const SPACE = 0x20
const DELETE = 0x7f

const isControl = (point: number): boolean => point < SPACE || point === DELETE

// A key's name is cosmetic, never part of a fingerprint or a trust decision,
// but it is all that tells two contacts apart in a list.
export function normalizeKeyName(name: unknown): string {
  if (typeof name !== 'string') return ''
  const shown = Array.from(name, (char) => (isControl(char.codePointAt(0) ?? 0) ? ' ' : char))
  return shown.join('').replaceAll(/\s+/g, ' ').trim()
}
