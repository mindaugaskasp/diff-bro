import { type FindMode, replaceText } from './replaceText'

export interface LineChoices {
  // A delimiter each line is also split on.
  readonly splitBy: string
  readonly shouldTrim: boolean
  readonly shouldDropBlank: boolean
  // Repeats go; the first of each stays.
  readonly shouldDedupe: boolean
  readonly sort: string
  readonly find: string
  readonly replace: string
  readonly mode: FindMode
  readonly isCaseInsensitive: boolean
  readonly prefix: string
  readonly suffix: string
  // What goes between lines when they are joined.
  readonly separator: string
}

export type LinesOutcome =
  | {
      readonly output: string
      readonly count: Readonly<Record<'in' | 'out' | 'dupes' | 'replaced', number>>
    }
  | { readonly error: string }

type Found = { readonly lines: string[]; readonly replaced: number } | { readonly error: string }

const collator = new Intl.Collator(undefined, { sensitivity: 'variant' })
const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'variant' })

function splitLines(text: string, splitBy: string): string[] {
  const lines = text === '' ? [] : text.split(/\r?\n/)
  return splitBy === '' ? lines : lines.flatMap((line) => line.split(splitBy))
}

// Each line on its own, which is what makes ^ and $ useful here. A bad regex is
// the same bad regex on every line, so the first failure ends it.
function replaceInLines(lines: readonly string[], choices: LineChoices): Found {
  const found: string[] = []
  let replaced = 0
  for (const text of lines) {
    const outcome = replaceText({ ...choices, text })
    if ('error' in outcome) return outcome
    found.push(outcome.output)
    replaced += outcome.count
  }
  return { lines: found, replaced }
}

function sortLines(lines: readonly string[], sort: string): readonly string[] {
  if (sort === 'none') return lines
  if (sort === 'natural') return lines.toSorted(naturalCollator.compare)
  if (sort === 'desc') return lines.toSorted((a, b) => collator.compare(b, a))
  return lines.toSorted(collator.compare)
}

// In order: split, trim, replace, drop blanks, dedupe, sort, wrap, join.
export function transformLines(text: string, choices: LineChoices): LinesOutcome {
  const raw = splitLines(text, choices.splitBy)
  const found = replaceInLines(choices.shouldTrim ? raw.map((line) => line.trim()) : raw, choices)
  if ('error' in found) return found
  const kept = choices.shouldDropBlank ? found.lines.filter((line) => line !== '') : found.lines
  const unique = choices.shouldDedupe ? [...new Set(kept)] : kept
  const sorted = sortLines(unique, choices.sort)
  return {
    output: sorted
      .map((line) => `${choices.prefix}${line}${choices.suffix}`)
      .join(choices.separator),
    count: {
      in: raw.length,
      out: sorted.length,
      dupes: kept.length - unique.length,
      replaced: found.replaced
    }
  }
}
