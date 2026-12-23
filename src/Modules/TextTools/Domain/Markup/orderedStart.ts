import type { BlockDraft } from './BlockDraft'

type Drafts = readonly (BlockDraft | null)[]

const depthsOf = (block: BlockDraft | null | undefined): number[] =>
  block?.type === 'list' ? (block.items ?? []).map((entry) => entry.depth ?? 1) : []

function isNestedList(block: BlockDraft | null | undefined): boolean {
  const depths = depthsOf(block)
  return depths.length > 0 && depths.every((depth) => depth > 1)
}

// A list nested under an item is a block of its own, so the numbered list after it carries on.
export function orderedStart(blocks: Drafts, index: number): number {
  let behind = index - 1
  while (isNestedList(blocks[behind])) behind -= 1
  const continued = blocks[behind]
  if (behind === index - 1 || continued?.isOrdered !== true) return 1
  const outermost = depthsOf(continued).filter((depth) => depth <= 1).length
  return orderedStart(blocks, behind) + outermost
}
