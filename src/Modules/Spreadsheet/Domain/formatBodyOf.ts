// The first section of a format code, without its decoration: escaped characters,
// "quoted text" and [Red] blocks, whose letters would otherwise read as tokens.
export function formatBodyOf(code: string): string {
  const [body = ''] = code
    .replaceAll(/\\./g, '')
    .replaceAll(/"[^"]*"/g, '')
    .replaceAll(/\[[^\]]*\]/g, '')
    .split(';')
  return body
}
