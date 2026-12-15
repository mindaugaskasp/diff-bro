import type { XmlElement } from './StructureReaders'

const byName = (first: readonly [string, string], second: readonly [string, string]): number =>
  first[0] < second[0] ? -1 : 1

function childrenByName(element: XmlElement): Map<string, unknown[]> {
  const named = new Map<string, unknown[]>()
  for (const child of element.children) {
    named.set(child.name, [...(named.get(child.name) ?? []), xmlTree(child)])
  }
  return named
}

function elementMap(element: XmlElement): unknown {
  // No prototype: an element named __proto__ is a key and not a swap of it.
  const tree: Record<string, unknown> = {}
  Object.setPrototypeOf(tree, null)
  for (const [name, stated] of element.attrs.toSorted(byName)) tree[`@${name}`] = stated
  for (const [name, children] of childrenByName(element)) {
    tree[name] = children.length === 1 ? children[0] : children
  }
  if (element.text !== '') tree['#text'] = element.text
  return tree
}

// An element as a map: attributes as @name, repeated children as a list,
// since element order matters, and text as #text. A leaf with nothing but
// text is its text, which keeps <name>bro</name> from nesting for nothing.
export function xmlTree(element: XmlElement): unknown {
  const isLeaf = element.attrs.length === 0 && element.children.length === 0
  return isLeaf ? element.text : elementMap(element)
}
