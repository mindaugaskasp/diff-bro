// The editor keeps one ending for a text, so a file that mixes them comes
// back out normalised, on lines the reader never touched too. It cannot be
// prevented, so it is said before anything is written.
export function hasMixedEndings(text: string): boolean {
  return text.includes('\r\n') && /(^|[^\r])\n/.test(text)
}
