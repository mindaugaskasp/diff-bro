const ESC = String.raw`\u001b`
const BELL = String.raw`\u0007`
// Not the built-in stripper: it leaves a window title with spaces half stripped.
const ANSI = new RegExp(
  `${ESC}\\[[0-9;?]*[ -/]*[@-~]|${ESC}\\][^${BELL}${ESC}]*(?:${BELL}|${ESC}\\\\)`,
  'g'
)

export function withoutAnsi(text: string): string {
  return text.replace(ANSI, '')
}
