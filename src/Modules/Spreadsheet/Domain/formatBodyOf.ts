// The first section, without escapes, "quoted text" and [blocks], whose letters would read as tokens.
export function formatBodyOf(code: string): string {
  const [body = ''] = code
    .replaceAll(/\\./g, '')
    .replaceAll(/"[^"]*"/g, '')
    .replaceAll(/\[[^\]]*\]/g, '')
    .split(';')
  return body
}
