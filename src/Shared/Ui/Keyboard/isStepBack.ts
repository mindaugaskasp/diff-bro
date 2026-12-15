const MOVES_WITHOUT_CARET = 'select, input:not([type="checkbox"]), [contenteditable]'

const hasModifier = (pressed: KeyboardEvent): boolean =>
  pressed.shiftKey || pressed.altKey || pressed.metaKey || pressed.ctrlKey

function isPlainLeft(pressed: KeyboardEvent): boolean {
  return (
    pressed.key === 'ArrowLeft' && !pressed.repeat && !pressed.isComposing && !hasModifier(pressed)
  )
}

interface Findable {
  closest(selector: string): unknown
}

function fieldOf(target: unknown, name: string): unknown {
  return typeof target === 'object' && target !== null ? Reflect.get(target, name) : undefined
}

function isFindable(target: unknown): target is Findable {
  return typeof fieldOf(target, 'closest') === 'function'
}

// ← is a cursor key until the caret has nowhere left to go, and a held key stops there.
export function isStepBack(pressed: KeyboardEvent): boolean {
  if (!isPlainLeft(pressed)) return false
  const target: unknown = pressed.target
  const start = fieldOf(target, 'selectionStart') ?? null
  if (start !== null) return start === 0 && fieldOf(target, 'selectionEnd') === 0
  return isFindable(target) ? !target.closest(MOVES_WITHOUT_CARET) : true
}
