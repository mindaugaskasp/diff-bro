// The family as the stylesheet takes it; nothing keeps the editor's own.
export function fontStack(family: string): string {
  return family === '' ? '' : `"${family}", monospace`
}
