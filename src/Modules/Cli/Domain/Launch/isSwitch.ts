// argv is shared with Chromium, whose switch list is open ended.
export function isSwitch(word: string): boolean {
  return word.startsWith('-')
}
