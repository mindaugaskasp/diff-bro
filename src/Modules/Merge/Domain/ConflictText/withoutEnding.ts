export function withoutEnding(raw: string): string {
  return raw.replace(/\r?\n$/, '')
}
