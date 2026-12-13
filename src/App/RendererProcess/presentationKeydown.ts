interface EscapeKey {
  readonly key: string
  readonly target: unknown
  preventDefault: () => void
}

// A dialog over the presentation, or Monaco's find widget, claims Escape
// first.
const isClaimedElsewhere = (pressed: EscapeKey): boolean => {
  const closest: unknown = Reflect.get(Object(pressed.target), 'closest')
  const isInEditor =
    typeof closest === 'function' &&
    Boolean(Reflect.apply(closest, pressed.target, ['.monaco-editor']))
  return document.querySelector('.dialog-backdrop') !== null || isInEditor
}

// Escape out of presentation, its only exit: presentation hides the chrome
// that would offer one.
export function presentationKeydown(
  pressed: EscapeKey,
  { isPresenting, exit }: { readonly isPresenting: () => boolean; readonly exit: () => void }
): void {
  if (!isPresenting() || pressed.key !== 'Escape' || isClaimedElsewhere(pressed)) return
  pressed.preventDefault()
  exit()
}
