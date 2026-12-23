// False only for text past the cap: what is no text is its reader's to refuse.
export function isTextWithin(given: unknown, most: number): boolean {
  return typeof given !== 'string' || given.length <= most
}
