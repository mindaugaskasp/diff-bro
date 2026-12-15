import type { PathOutcome } from '../Json/PathOutcome'
import type { XmlNode } from './XmlNode'
import { groupOf } from '../../../../Shared/Kernel/groupOf'

type Found = XmlNode | string

interface Step {
  readonly isDeep: boolean
  readonly name: string
  // Counted from one, as XPath counts; zero is no index.
  readonly index: number
}

// Sticky, so a gap between steps is an unsupported path and not a skipped one.
const STEP = /(\/\/|\/)(@?[A-Za-z_*][\w:.-]*|\*)(\[(\d+)\])?/y

function stepOf(match: RegExpExecArray): Step {
  return { isDeep: match[1] === '//', name: groupOf(match, 2), index: Number(match[4] ?? 0) }
}

function stepsOf(path: string): Step[] | null {
  const trimmed = path.trim()
  if (trimmed === '') return []
  const rooted = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  const steps: Step[] = []
  STEP.lastIndex = 0
  while (STEP.lastIndex < rooted.length) {
    const match = STEP.exec(rooted)
    if (!match) return null
    steps.push(stepOf(match))
  }
  return steps
}

function descendantsOf(node: XmlNode): XmlNode[] {
  return node.children.flatMap((child) => [child, ...descendantsOf(child)])
}

function candidatesOf(nodes: readonly XmlNode[], isDeep: boolean): XmlNode[] {
  return nodes.flatMap((node) => (isDeep ? descendantsOf(node) : node.children))
}

function attributesOf(nodes: readonly XmlNode[], name: string): string[] {
  return nodes.flatMap((node) =>
    node.attrs.filter(([key]) => name === '*' || key === name).map(([, text]) => text)
  )
}

function follow(step: Step, nodes: readonly XmlNode[]): Found[] {
  if (step.name.startsWith('@')) return attributesOf(nodes, step.name.slice(1))
  const pool = candidatesOf(nodes, step.isDeep).filter(
    (node) => step.name === '*' || node.name === step.name
  )
  return step.index === 0 ? pool : pool.slice(step.index - 1, step.index)
}

// /name selects the root itself; //name and /@attr search from it.
function fromRoot(step: Step, root: XmlNode): Found[] {
  if (step.isDeep || step.name.startsWith('@')) return follow(step, [root])
  return step.name === '*' || step.name === root.name ? [root] : []
}

function isElements(found: readonly Found[]): found is readonly XmlNode[] {
  return found.every((node) => typeof node !== 'string')
}

// A subset of XPath: /a/b · //b · [n] · @attr · *
export function xpath(root: XmlNode, path: string): PathOutcome<Found> {
  const steps = stepsOf(path)
  if (steps === null) return { error: 'Unsupported path.' }
  const [first, ...rest] = steps
  if (!first) return { matches: [root] }
  let found = fromRoot(first, root)
  for (const step of rest) found = isElements(found) ? follow(step, found) : []
  return { matches: found }
}
