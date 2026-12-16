import {
  type Rgb,
  composite,
  contrastRatio,
  groundOf,
  isPainted,
  parseColour
} from './colourContrast.ts'
import type { ProbeStyles } from './ProbeStyles.ts'

export interface Measurement {
  readonly text: number
  readonly border: number | null
  readonly shadow: number | null
  readonly outline: number | null
  readonly face: Rgb
  readonly step: number | null
}

// An underline drawn as an inset box-shadow: its colour leads the computed value.
const shadowColour = (boxShadow: string): number[] =>
  parseColour(/^(rgba?|color)\([^)]*\)/.exec(boxShadow)?.[0] ?? '')

// Without a baseline, the step is the face against what is behind it.
export function measurementOf(styles: ProbeStyles, baseline?: Rgb): Measurement {
  const behind = groundOf(styles.grounds)
  const own = parseColour(styles.background)
  const surface = isPainted(own) ? composite(own, behind) : behind
  const against = (colour: readonly number[]): number | null =>
    colour.length >= 3 ? contrastRatio(composite(colour, surface), surface) : null
  const hasBorder = Number.parseFloat(styles.borderWidth) > 0
  return {
    text: contrastRatio(composite(parseColour(styles.color), surface), surface),
    border: against(hasBorder ? parseColour(styles.borderColor) : []),
    shadow: against(shadowColour(styles.boxShadow)),
    outline: against(styles.outlineStyle === 'none' ? [] : parseColour(styles.outlineColor)),
    face: surface,
    step: contrastRatio(baseline ?? behind, surface)
  }
}
