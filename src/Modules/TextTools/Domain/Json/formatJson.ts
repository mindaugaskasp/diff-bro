const INDENT = 2

// Throws on text that does not parse.
export function formatJson(content: string): string {
  const tree: unknown = JSON.parse(content)
  return JSON.stringify(tree, null, INDENT)
}
