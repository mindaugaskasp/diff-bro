// A field where Ctrl or Cmd+V must paste as usual, never be taken.
export function isEditableTarget(target: unknown): boolean {
  if (typeof target !== 'object' || target === null) return false
  const tag: unknown = Reflect.get(target, 'tagName')
  return tag === 'INPUT' || tag === 'TEXTAREA' || Reflect.get(target, 'isContentEditable') === true
}
