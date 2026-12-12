// A text as its lines. One newline at the end is dropped, so that a file
// ending in one has no phantom last line.
export function splitDiffLines(text: string): string[] {
  const body = text.endsWith('\n') ? text.slice(0, -1) : text
  return body === '' ? [] : body.split('\n')
}
