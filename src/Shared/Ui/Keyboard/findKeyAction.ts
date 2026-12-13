type FindAction = 'find' | 'replace'

type FindPress = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'metaKey' | 'ctrlKey' | 'altKey'> & {
  readonly code?: string
}

const MAC: Readonly<Record<string, FindAction>> = { f: 'find', 'f+alt': 'replace' }
const OTHERS: Readonly<Record<string, FindAction>> = { f: 'find', h: 'replace' }

// The physical key: Option turns F into ƒ on a Mac, so the key alone
// would miss Cmd+Option+F.
const letterOf = (pressed: FindPress): string =>
  (pressed.code?.startsWith('Key') === true ? pressed.code.slice(3) : pressed.key).toLowerCase()

const hasFindModifier = (pressed: FindPress, isMac: boolean): boolean =>
  !pressed.shiftKey &&
  (isMac ? pressed.metaKey && !pressed.ctrlKey : pressed.ctrlKey && !pressed.metaKey)

export function findKeyAction(
  pressed: FindPress,
  { isMac }: { readonly isMac: boolean }
): FindAction | null {
  if (!hasFindModifier(pressed, isMac)) return null
  return (isMac ? MAC : OTHERS)[letterOf(pressed) + (pressed.altKey ? '+alt' : '')] ?? null
}
