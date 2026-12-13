// Anything as text, the way String() writes it, and nothing for null or undefined.
export function stringOf(held: unknown): string {
  return [held].join('')
}
