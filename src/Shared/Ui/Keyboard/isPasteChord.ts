// Ctrl+V, or Cmd+V on macOS, with no other modifier.
export function isPasteChord(
  pressed: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>
): boolean {
  const hasModifier = pressed.metaKey || pressed.ctrlKey
  return hasModifier && !pressed.altKey && !pressed.shiftKey && pressed.key.toLowerCase() === 'v'
}
