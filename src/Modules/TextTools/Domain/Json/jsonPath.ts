import type { PathOutcome } from './PathOutcome'

type Step =
  | { readonly kind: 'child' | 'recursive'; readonly key: string }
  | { readonly kind: 'index'; readonly index: number }
  | { readonly kind: 'wild' }

// Groups: a recursive key, then a child key bare, single-quoted or double-quoted,
// then an array index. A match with none of them is a wildcard.
const STEP = /\.\.(\w+)|\.(\w+)|\.\*|\['([^']*)'\]|\["([^"]*)"\]|\[(\d+)\]|\[\*\]/y

function stepOf(match: RegExpExecArray): Step {
  const [, recursive, bare, single, double, index] = match
  if (recursive !== undefined) return { kind: 'recursive', key: recursive }
  const key = bare ?? single ?? double
  if (key !== undefined) return { kind: 'child', key }
  return index === undefined ? { kind: 'wild' } : { kind: 'index', index: Number(index) }
}

// The leading $ is optional, and so is the dot before a first bare key.
function rootedPath(path: string): string {
  const trimmed = path.trim()
  const rooted = trimmed.startsWith('$') ? trimmed.slice(1) : trimmed
  return rooted === '' || /^[.[]/.test(rooted) ? rooted : `.${rooted}`
}

function stepsOf(path: string): Step[] | null {
  const source = rootedPath(path)
  const steps: Step[] = []
  STEP.lastIndex = 0
  while (STEP.lastIndex < source.length) {
    const match = STEP.exec(source)
    if (!match) return null
    steps.push(stepOf(match))
  }
  return steps
}

function isArrayNode(node: unknown): node is readonly unknown[] {
  return Array.isArray(node)
}

function isRecord(node: unknown): node is Readonly<Record<string, unknown>> {
  return node !== null && typeof node === 'object' && !isArrayNode(node)
}

function childrenOf(node: unknown): readonly unknown[] {
  if (isArrayNode(node)) return node
  return isRecord(node) ? Object.values(node) : []
}

function ownChild(node: unknown, key: string): unknown[] {
  return isRecord(node) && Object.hasOwn(node, key) ? [node[key]] : []
}

function elementAt(node: unknown, index: number): unknown[] {
  return isArrayNode(node) && index < node.length ? [node[index]] : []
}

// A key is gathered where it is met, before what lies under it. A string is
// never re-parsed, even when it holds JSON.
function everyDepth(node: unknown, key: string): unknown[] {
  if (isArrayNode(node)) return node.flatMap((child) => everyDepth(child, key))
  if (!isRecord(node)) return []
  return Object.entries(node).flatMap(([name, child]) => [
    ...(name === key ? [child] : []),
    ...everyDepth(child, key)
  ])
}

function follow(step: Step, node: unknown): readonly unknown[] {
  switch (step.kind) {
    case 'child':
      return ownChild(node, step.key)
    case 'index':
      return elementAt(node, step.index)
    case 'wild':
      return childrenOf(node)
    case 'recursive':
      return everyDepth(node, step.key)
  }
}

// A subset of JSONPath: $ · .key and ['key'] · [n] · [*] and .* · ..key
export function jsonPath(root: unknown, path: string): PathOutcome<unknown> {
  const steps = stepsOf(path)
  if (steps === null) return { error: 'Unsupported path.' }
  let found: unknown[] = [root]
  for (const step of steps) found = found.flatMap((node) => follow(step, node))
  return { matches: found }
}
