import { type Paint, alphaOf, contrast, flattenOnto } from './colour.ts'
import { type ColourRule, componentColourRules } from './colourRules.ts'
import { lowest } from './lowest.ts'
import { paintOf } from './paintOf.ts'
import { pairBaseline, pairKey, staleFailures } from './pairBaseline.ts'
import { THEMES, tokenMapFor } from './palette.ts'
import type { TokenMap } from './tokenBlocks.ts'

const TEXT_MIN = 4.5
const LARGE_MIN = 3.0
const SKIP_VALUE = /^(inherit|currentcolor|initial|unset|revert|none|transparent)$/i
const TOKEN = /^var\((--[a-z0-9-]+)\)$/i
const PIXELS = /^([\d.]+)px$/

interface PairMeasure {
  readonly theme: string
  readonly where: string
  readonly ratio: number
  readonly min: number
}

interface RuleMeasures {
  readonly measures: readonly PairMeasure[]
  readonly isSkipped: boolean
}

const sizeTextOf = (written: string, map: TokenMap): string => {
  const token = TOKEN.exec(written)?.[1]
  return token === undefined ? written : (map[token] ?? '')
}

// An unreadable size counts as body text, the stricter floor.
function pixelsOf(written: string | undefined, map: TokenMap): number | undefined {
  if (!written) return undefined
  const pixels = PIXELS.exec(sizeTextOf(written, map))?.[1]
  return pixels === undefined ? undefined : Number(pixels)
}

// WCAG large text: >= 24px, or >= 18.66px when bold.
function floorFor(rule: ColourRule, map: TokenMap): number {
  const size = pixelsOf(rule.fontSize, map)
  if (size === undefined) return TEXT_MIN
  const isBold = Number(rule.weight) >= 700
  return size >= 24 || (size >= 18.66 && isBold) ? LARGE_MIN : TEXT_MIN
}

function paintsOf(rule: ColourRule, map: TokenMap): readonly [Paint, Paint] | undefined {
  try {
    return [paintOf(rule.color, map, new Set()), paintOf(rule.ground, map, new Set())]
  } catch {
    return undefined
  }
}

// A translucent ground is painted over something this check cannot see.
function measureFor(rule: ColourRule, theme: string): PairMeasure | undefined {
  const map = tokenMapFor(theme)
  const paints = paintsOf(rule, map)
  if (paints === undefined || alphaOf(paints[1]) !== 1) return undefined
  const [ink, ground] = paints
  const ratio = contrast(flattenOnto(ink, ground), ground)
  return { theme, where: rule.where, ratio, min: floorFor(rule, map) }
}

function measuresOf(rule: ColourRule): RuleMeasures {
  if (SKIP_VALUE.test(rule.color) || SKIP_VALUE.test(rule.ground))
    return { measures: [], isSkipped: true }
  const measures: PairMeasure[] = []
  for (const theme of THEMES) {
    const measure = measureFor(rule, theme)
    if (measure === undefined) return { measures, isSkipped: true }
    measures.push(measure)
  }
  return { measures, isSkipped: false }
}

function failureOf(measure: PairMeasure, known: number | undefined): string | undefined {
  const { theme, where, ratio, min } = measure
  if (known === undefined)
    return `${theme}: ${where} — text ${ratio.toFixed(2)} < ${String(min)} on its own background`
  if (ratio >= known - 0.01) return undefined
  return (
    `${theme}: ${where} — text ${ratio.toFixed(2)} is WORSE than its baseline ` +
    `${known.toFixed(2)}; the ratchet only turns one way`
  )
}

function printSummary(rules: number, ruleMeasures: readonly RuleMeasures[], held: number): void {
  const measures = ruleMeasures.flatMap((entry) => entry.measures)
  const worst = lowest(measures, { theme: '', where: '', ratio: Infinity, min: 0 })
  if (!Number.isFinite(worst.ratio)) return
  const skipped = ruleMeasures.filter((entry) => entry.isSkipped).length
  console.log(
    `component pairs: ${String(rules)} rules set colour AND background; worst ` +
      `${worst.ratio.toFixed(2)} — ${worst.theme} ${worst.where}, ` +
      `floor ${String(worst.min)}`
  )
  console.log(
    `component pairs: ${String(skipped)} skipped (ground not decidable from the rule), ` +
      `${String(held)} known-below-floor held at their baseline\n`
  )
}

export function componentPairFailures(): string[] {
  const baseline = pairBaseline()
  const rules = componentColourRules()
  const ruleMeasures = rules.map(measuresOf)
  const measures = ruleMeasures.flatMap((entry) => entry.measures)
  const below = measures.filter((measure) => measure.ratio < measure.min)
  const keyed = below.map((measure) => ({ measure, key: pairKey(measure.theme, measure.where) }))
  const judged = keyed.map((entry) => ({
    ...entry,
    failure: failureOf(entry.measure, baseline.get(entry.key))
  }))
  const heldKeys = judged.filter((entry) => entry.failure === undefined).map((entry) => entry.key)
  const measured = new Set(measures.map((measure) => pairKey(measure.theme, measure.where)))
  const failures = [
    ...judged.flatMap((entry) => (entry.failure === undefined ? [] : [entry.failure])),
    ...staleFailures(baseline, new Set(heldKeys), measured)
  ]
  printSummary(rules.length, ruleMeasures, heldKeys.length)
  return failures
}
