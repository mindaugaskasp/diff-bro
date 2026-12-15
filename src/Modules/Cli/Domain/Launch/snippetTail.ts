import { stringsOf } from './stringsOf'

// The words after `create snippet` in the unfiltered argv: the snippet's own
// flags are read from there, never carved out of the switches every launch may carry.
export function snippetTail(argv: unknown): string[] {
  const words = stringsOf(argv)
  const verb = words.findIndex((word, index) => word === 'create' && words[index + 1] === 'snippet')
  return verb === -1 ? [] : words.slice(verb + 2)
}
