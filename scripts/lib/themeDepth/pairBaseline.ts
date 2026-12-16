import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from '../../../src/Shared/Kernel/z.ts'
import { ROOT } from './palette.ts'

const BaselineSchema = z.array(
  z.looseObject({ theme: z.string(), where: z.string(), ratio: z.number() })
)

type BaselineEntry = z.infer<typeof BaselineSchema>[number]

const baselinePath = join(ROOT, 'scripts/theme-pair-baseline.json')

export const pairKey = (theme: string, where: string): string => `${theme}|${where}`

const baselineEntries = (): BaselineEntry[] =>
  BaselineSchema.parse(JSON.parse(readFileSync(baselinePath, 'utf8')))

// Pairs below the floor when the check arrived: each may only get better, and one that clears fails until deleted.
export const pairBaseline = (): ReadonlyMap<string, number> =>
  new Map(baselineEntries().map((entry) => [pairKey(entry.theme, entry.where), entry.ratio]))

function pruneBaseline(held: ReadonlySet<string>, stale: number): void {
  const kept = baselineEntries().filter((entry) => held.has(pairKey(entry.theme, entry.where)))
  writeFileSync(baselinePath, `${JSON.stringify(kept, null, 2)}\n`)
  console.log(`pruned ${String(stale)} stale baseline entries — ${String(kept.length)} remain\n`)
}

const shown = (key: string): string => key.replace('|', ': ')

export function staleFailures(
  baseline: ReadonlyMap<string, number>,
  held: ReadonlySet<string>,
  measured: ReadonlySet<string>
): string[] {
  const stale = [...baseline.keys()].filter((key) => !held.has(key))
  if (stale.length === 0) return []
  if (process.argv.includes('--prune')) {
    pruneBaseline(held, stale.length)
    return []
  }
  return [
    ...stale
      .filter((key) => measured.has(key))
      .map((key) => `${shown(key)} — now CLEARS its floor; delete its baseline line`),
    ...stale
      .filter((key) => !measured.has(key))
      .map((key) => `${shown(key)} — baselined pair no longer exists; delete its line`)
  ]
}
