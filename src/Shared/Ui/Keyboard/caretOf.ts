interface Caret {
  readonly start: number
  readonly end: number
  readonly length: number
}

const numberIn = (target: object, name: string): number | null => {
  const held: unknown = Reflect.get(target, name)
  return typeof held === 'number' ? held : null
}

const lengthIn = (target: object): number => {
  const text: unknown = Reflect.get(target, 'value')
  return typeof text === 'string' ? text.length : 0
}

// Where the caret is in the field a key was pressed in; null where the
// target is no field.
export function caretOf(target: unknown): Caret | null {
  if (typeof target !== 'object' || target === null) return null
  const start = numberIn(target, 'selectionStart')
  if (start === null) return null
  return { start, end: numberIn(target, 'selectionEnd') ?? start, length: lengthIn(target) }
}
