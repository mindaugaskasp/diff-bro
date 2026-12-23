const WORDS: Readonly<Record<string, readonly [mac: string, other: string]>> = {
  ['CommandOrControl']: ['Cmd', 'Ctrl'],
  ['Control']: ['Ctrl', 'Ctrl'],
  ['Super']: ['Cmd', 'Super']
}

// A binding spelled the way every shortcut label in the app is: Cmd+Shift+P.
export function acceleratorLabel(stated: unknown, isMac: boolean): string {
  if (typeof stated !== 'string') return ''
  return stated
    .split('+')
    .map((part) => WORDS[part]?.[isMac ? 0 : 1] ?? part)
    .join('+')
}
