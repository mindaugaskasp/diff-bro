const INLINE_NAMES: ReadonlySet<string> = new Set([
  '#text',
  'STRONG',
  'EM',
  'U',
  'S',
  'B',
  'I',
  'CODE',
  'SPAN',
  'A',
  'BR'
])

// Typing into an empty contenteditable puts its first line straight under the
// root, in no block.
export function isLooseNode(node: Node): boolean {
  return INLINE_NAMES.has(node.nodeName)
}
