// What a capture group of a match holds; empty for a group that took no part.
export function groupOf(match: RegExpExecArray, group: number): string {
  return match[group] ?? ''
}
