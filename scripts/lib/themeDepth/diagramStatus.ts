import { type Paint, contrast } from './colour.ts'
import { messageOf } from './messageOf.ts'
import { oklabDistance } from './oklab.ts'
import { resolveToken } from './paintOf.ts'
import { THEMES, tokenMapFor } from './palette.ts'
import type { TokenMap } from './tokenBlocks.ts'

// Each status must be legible on the card AND tellable apart from the other two.
const DG_MIN = 3.0
const DG_DELTA_E = 0.1
const DG_KEYS = ['--dg-add', '--dg-del', '--dg-chg']

interface Status {
  readonly key: string
  readonly paint: Paint
}

interface StatusContrast {
  readonly ratio: number
  readonly theme: string
  readonly key: string
}

interface StatusDistance {
  readonly distance: number
  readonly theme: string
  readonly pair: string
}

interface ThemeStatuses {
  readonly contrasts: readonly StatusContrast[]
  readonly distances: readonly StatusDistance[]
  readonly failures: readonly string[]
}

const pairsOf = <TEntry>(entries: readonly TEntry[]): (readonly [TEntry, TEntry])[] =>
  entries.flatMap((first, index) =>
    entries.slice(index + 1).map((second): readonly [TEntry, TEntry] => [first, second])
  )

function statusesIn(theme: string, map: TokenMap): { statuses: Status[]; failures: string[] } {
  const statuses: Status[] = []
  const failures: string[] = []
  for (const key of DG_KEYS) {
    try {
      statuses.push({ key, paint: resolveToken(key, map) })
    } catch (error) {
      failures.push(`${theme}: ${key} — ${messageOf(error)}`)
    }
  }
  return { statuses, failures }
}

function distancesOf(theme: string, statuses: readonly Status[]): StatusDistance[] {
  return pairsOf(statuses).map(([first, second]) => ({
    distance: oklabDistance(first.paint, second.paint),
    theme,
    pair: `${first.key}/${second.key}`
  }))
}

function themeStatuses(theme: string): ThemeStatuses | undefined {
  const map = tokenMapFor(theme)
  let card: Paint
  try {
    card = resolveToken('--bg-raised', map)
  } catch {
    return undefined
  }
  const { statuses, failures } = statusesIn(theme, map)
  const contrasts = statuses.map(({ key, paint }) => ({ ratio: contrast(paint, card), theme, key }))
  const distances = distancesOf(theme, statuses)
  const faint = contrasts
    .filter(({ ratio }) => ratio < DG_MIN)
    .map(
      ({ key, ratio }) => `${theme}: ${key} ${ratio.toFixed(2)} < ${String(DG_MIN)} on --bg-raised`
    )
  const alike = distances
    .filter(({ distance }) => distance < DG_DELTA_E)
    .map(
      ({ pair, distance }) =>
        `${theme}: ${pair.replace('/', ' and ')} are OKLab ${distance.toFixed(3)} apart ` +
        `(< ${String(DG_DELTA_E)}) — two statuses would read as one`
    )
  return { contrasts, distances, failures: [...failures, ...faint, ...alike] }
}

function printWorst(statuses: readonly ThemeStatuses[]): void {
  const worst = statuses
    .flatMap((theme) => theme.contrasts)
    .reduce((low, next) => (next.ratio < low.ratio ? next : low), {
      ratio: Infinity,
      theme: '',
      key: ''
    })
  if (!Number.isFinite(worst.ratio)) return
  const closest = statuses
    .flatMap((theme) => theme.distances)
    .reduce((low, next) => (next.distance < low.distance ? next : low), {
      distance: Infinity,
      theme: '',
      pair: ''
    })
  console.log(
    `diagram status: worst contrast ${worst.ratio.toFixed(2)} — ${worst.theme} ` +
      `${worst.key}, floor ${String(DG_MIN)}`
  )
  console.log(
    `diagram status: closest pair ΔE ${closest.distance.toFixed(3)} — ${closest.theme} ` +
      `${closest.pair}, floor ${String(DG_DELTA_E)}\n`
  )
}

export function diagramStatusFailures(): string[] {
  const statuses = THEMES.map(themeStatuses).filter((entry) => entry !== undefined)
  printWorst(statuses)
  return statuses.flatMap((entry) => entry.failures)
}
