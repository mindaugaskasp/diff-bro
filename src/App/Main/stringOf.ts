// Anything as text, the way String() writes it, and nothing for null or
// undefined: the log keeps an object as [object Object] rather than refuse
// the line.
export function stringOf(held: unknown): string {
  return [held].join('')
}
