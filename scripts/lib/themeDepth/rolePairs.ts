import { contrast, flattenOnto, luminance } from './colour.ts'
import { messageOf } from './messageOf.ts'
import { resolveToken } from './paintOf.ts'
import { THEMES, tokenMapFor } from './palette.ts'
import { ROLE_CONTRACT, type RolePair } from './roleContract.ts'
import type { TokenMap } from './tokenBlocks.ts'

type Cell = number | string

interface Judgement {
  readonly cell: Cell
  readonly failures: readonly string[]
}

interface RoleRow {
  readonly theme: string
  readonly cells: ReadonlyMap<string, Cell>
}

// A veil is only a colour once painted, so both sides land on the chrome.
function ratioFor(pair: RolePair, map: TokenMap): number {
  const ground = resolveToken('--bg-panel', map)
  const ink = flattenOnto(resolveToken(`--${pair.a}`, map), ground)
  return contrast(ink, flattenOnto(resolveToken(`--${pair.b}`, map), ground))
}

function judgeRole(pair: RolePair, theme: string, map: TokenMap): Judgement {
  if (pair.themes !== undefined && !pair.themes.includes(theme)) return { cell: '—', failures: [] }
  try {
    const ratio = ratioFor(pair, map)
    const failure = `${theme}: ${pair.key} ${ratio.toFixed(2)} < ${String(pair.min)} (${pair.kind})`
    return { cell: ratio, failures: ratio < pair.min ? [failure] : [] }
  } catch (error) {
    return { cell: 'ERR', failures: [`${theme}: ${pair.key} — ${messageOf(error)}`] }
  }
}

function themeRow(theme: string): { row: RoleRow; failures: string[] } {
  const map = tokenMapFor(theme)
  const judged = ROLE_CONTRACT.map((pair) => ({ pair, ...judgeRole(pair, theme, map) }))
  return {
    row: { theme, cells: new Map(judged.map(({ pair, cell }) => [pair.key, cell])) },
    failures: judged.flatMap((judgement) => judgement.failures)
  }
}

// A contrast ratio cannot tell a lifted card from a sunken one, so the direction is checked.
function cardDirectionFailures(): string[] {
  return THEMES.filter((theme) => {
    const map = tokenMapFor(theme)
    const ground = luminance(resolveToken('--bg', map))
    const panel = luminance(resolveToken('--bg-panel', map))
    const card = luminance(resolveToken('--bg-card', map))
    return ground > panel && card < panel
  }).map((theme) => `${theme}: card/panel — card is darker than the panel`)
}

const pad = (text: Cell, width: number): string => String(text).padEnd(width)

function printReport(rows: readonly RoleRow[]): void {
  const keys = ROLE_CONTRACT.map((pair) => pair.key)
  const width = Math.max(...keys.map((key) => key.length), 6) + 1
  const shown = (cell: Cell | undefined): string =>
    pad(typeof cell === 'number' ? cell.toFixed(2) : String(cell), width)
  console.log('\nTheme surface-depth report (contrast ratios):\n')
  console.log(pad('theme', 9) + keys.map((key) => pad(key, width)).join(''))
  for (const { theme, cells } of rows) {
    console.log(pad(theme, 9) + keys.map((key) => shown(cells.get(key))).join(''))
  }
  console.log('\nfloors:    ' + ROLE_CONTRACT.map((pair) => pad(pair.min, width)).join(''))
}

export function rolePairFailures(): string[] {
  const judged = THEMES.map(themeRow)
  const failures = [...judged.flatMap((entry) => entry.failures), ...cardDirectionFailures()]
  printReport(judged.map((entry) => entry.row))
  return failures
}
