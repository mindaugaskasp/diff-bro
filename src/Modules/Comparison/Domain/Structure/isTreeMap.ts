export function isTreeMap(tree: unknown): tree is Readonly<Record<string, unknown>> {
  return tree !== null && typeof tree === 'object' && !Array.isArray(tree)
}
