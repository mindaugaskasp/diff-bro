// The home folder, as ~.
export function redactHome(text: string, homeDir: string | undefined): string {
  if (!homeDir) return text
  const escaped = homeDir.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)
  return text.replaceAll(new RegExp(escaped, 'g'), '~')
}
