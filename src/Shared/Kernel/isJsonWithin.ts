// Measured as the JSON it would be written as; nothing at all is written as
// nothing. A cycle or a BigInt, which a window can send and JSON cannot hold,
// is refused with what is too long.
export function isJsonWithin(given: unknown, most: number): boolean {
  if (given === undefined) return true
  try {
    return JSON.stringify(given).length <= most
  } catch {
    return false
  }
}
