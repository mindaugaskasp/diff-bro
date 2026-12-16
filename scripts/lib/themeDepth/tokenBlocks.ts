import { groupOf } from './groupOf.ts'

export type TokenMap = Readonly<Record<string, string>>

// Comments are stripped first: they hold `--token: text` prose.
const COMMENT = /\/\*[\s\S]*?\*\//g
const BLOCK = /(:root(?:\[data-theme='[a-z]+'\])?)\s*\{([^}]*)\}/g
const DECLARATION = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi

const declarationsIn = (body: string): TokenMap =>
  Object.fromEntries(
    [...body.matchAll(DECLARATION)].map((match) => [
      groupOf(match, 1).trim(),
      groupOf(match, 2).trim()
    ])
  )

export function tokenBlocks(css: string): Readonly<Record<string, TokenMap>> {
  const blocks: Record<string, TokenMap> = {}
  for (const block of css.replace(COMMENT, '').matchAll(BLOCK)) {
    const selector = groupOf(block, 1)
    blocks[selector] = { ...blocks[selector], ...declarationsIn(groupOf(block, 2)) }
  }
  return blocks
}
