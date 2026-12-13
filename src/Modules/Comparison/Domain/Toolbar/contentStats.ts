// What the status bar says of a text, its characters counted as code
// points. No text is one empty line, as an editor shows it.
export function contentStats(text = ''): { lines: number; characters: number } {
  return { lines: text.split(/\r\n|\r|\n/u).length, characters: Array.from(text).length }
}
