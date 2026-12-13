export function tabCycleAction(pressed: KeyboardEvent): 'tab-next' | 'tab-prev' | null {
  if (pressed.key !== 'Tab' || !pressed.ctrlKey || pressed.metaKey || pressed.altKey) return null
  return pressed.shiftKey ? 'tab-prev' : 'tab-next'
}
