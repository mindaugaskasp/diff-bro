const INTERPRETERS: readonly (readonly [RegExp, string])[] = [
  [/\bpython[\d.]*\b/u, 'python'],
  [/\bphp\b/u, 'php'],
  [/\bnode\b/u, 'javascript']
]

// The language a shebang names on the first line, which is the surest
// sign there is. An interpreter this does not know is still a shell
// script.
export function shebangLanguage(text: string): string | null {
  const [first = ''] = text.split('\n', 1)
  if (!first.startsWith('#!')) return null
  return INTERPRETERS.find(([interpreter]) => interpreter.test(first))?.[1] ?? 'shell'
}
