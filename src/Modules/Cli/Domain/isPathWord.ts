// Structural, not by name: an entry point is a path and every command is a bare
// word. Matching on names read any checkout not called diffbro as a command.
export function isPathWord(word: string): boolean {
  return word === '.' || word.includes('/') || word.includes('\\')
}
