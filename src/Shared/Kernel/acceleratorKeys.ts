const GLYPHS: Readonly<Record<string, readonly [mac: string, other: string]>> = {
  ['CommandOrControl']: ['⌘', 'Ctrl'],
  ['Control']: ['⌃', 'Ctrl'],
  ['Alt']: ['⌥', 'Alt'],
  ['Shift']: ['⇧', 'Shift'],
  ['Super']: ['⌘', 'Super']
}

// The keys of a binding as the platform writes them, one for each chip.
// The glyphs are text here, the label of a shortcut, and no icons.
export function acceleratorKeys(stated: unknown, isMac: boolean): string[] {
  if (typeof stated !== 'string' || stated === '') return []
  return stated.split('+').map((part) => GLYPHS[part]?.[isMac ? 0 : 1] ?? part)
}
