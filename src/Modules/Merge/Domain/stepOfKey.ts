type Modifier = 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'
type Pressed = { readonly key: string } & Partial<Readonly<Record<Modifier, boolean>>>

// Which way F7 steps through the regions, back with Shift; 0 for any other
// key. It is the key for the next difference in the editors people come from.
export function stepOfKey(pressed: Pressed): number {
  const isStep = pressed.key === 'F7' && !pressed.ctrlKey && !pressed.metaKey && !pressed.altKey
  if (!isStep) return 0
  return pressed.shiftKey ? -1 : 1
}
