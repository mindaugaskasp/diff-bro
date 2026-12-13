import type { Ref } from 'vue'

const STEP = 48
const PAGE_SHARE = 0.9
const DIRECTIONS: ReadonlyMap<string, number> = new Map([
  ['ArrowDown', 1],
  ['PageDown', 1],
  ['ArrowUp', -1],
  ['PageUp', -1]
])

function fieldOf(target: unknown, name: string): unknown {
  return typeof target === 'object' && target !== null ? Reflect.get(target, name) : undefined
}

// Only a textarea can still use an up or down press, and only while its caret
// has somewhere to go.
function isWantedByField(target: unknown, direction: number): boolean {
  const caret = fieldOf(target, 'selectionStart')
  const text = fieldOf(target, 'value')
  if (fieldOf(target, 'tagName') !== 'TEXTAREA' || typeof caret !== 'number') return false
  return direction > 0 ? caret < String(text).length : caret > 0
}

const hasModifier = (pressed: KeyboardEvent): boolean =>
  pressed.metaKey || pressed.ctrlKey || pressed.altKey

// Which way a press scrolls the panel; zero when it is not the panel's to take.
function directionOf(pressed: KeyboardEvent): number {
  const direction = hasModifier(pressed) ? 0 : (DIRECTIONS.get(pressed.key) ?? 0)
  return isWantedByField(pressed.target, direction) ? 0 : direction
}

// Arrow and Page keys scroll a tool panel once the focused field has no caret
// left to give. The launcher window is short, so a tall panel is otherwise out
// of the keyboard's reach.
export function usePanelScroll(panel: Readonly<Ref<HTMLElement | null>>): {
  readonly onKeydown: (pressed: KeyboardEvent) => void
} {
  const onKeydown = (pressed: KeyboardEvent): void => {
    const direction = directionOf(pressed)
    const scrolled = panel.value
    if (direction === 0 || !scrolled) return
    const before = scrolled.scrollTop
    const isPaging = pressed.key.startsWith('Page')
    scrolled.scrollTop += direction * (isPaging ? scrolled.clientHeight * PAGE_SHARE : STEP)
    if (scrolled.scrollTop !== before) pressed.preventDefault()
  }
  return { onKeydown }
}
