import { compileSearch } from './compileSearch'
import { faultMessage } from '../../../../Shared/Kernel/faultMessage'
import { REGEX_LIMITS } from './regexLimits'
import type { RegexSearch } from './RegexSearch'
import { RegexWalkBuilder } from './RegexWalkBuilder'
import type { RegexWalk } from './RegexWalk'

export interface RegexOutcome extends RegexWalk {
  // An invalid pattern, said the way JavaScript says it.
  readonly error?: string
  // The time budget ran out before the subject did.
  readonly isTruncated: boolean
  // The match ceiling was reached.
  readonly isCapped: boolean
}

type Stop = 'capped' | 'truncated' | null

function stopOf(builder: RegexWalkBuilder, isOverBudget: () => boolean): Stop {
  if (builder.matchCount >= REGEX_LIMITS.maxMatches) return 'capped'
  return isOverBudget() ? 'truncated' : null
}

// Throws what the RegExp constructor throws for an invalid pattern.
function walk(search: RegexSearch, subject: string, now: () => number): RegexOutcome {
  const pattern = compileSearch(search)
  const builder = new RegexWalkBuilder(subject)
  const started = now()
  const isOverBudget = (): boolean => now() - started > REGEX_LIMITS.timeBudgetMs
  let stop: Stop = null
  for (let match = pattern.exec(subject); match !== null; match = pattern.exec(subject)) {
    stop = stopOf(builder, isOverBudget)
    if (stop !== null) break
    builder.take(match)
    // A zero-width match never advances lastIndex on its own.
    if (match[0] === '') pattern.lastIndex += 1
  }
  return { ...builder.build(), isTruncated: stop === 'truncated', isCapped: stop === 'capped' }
}

function noMatches(subject: string): RegexOutcome {
  const segments = subject === '' ? [] : [{ text: subject, isMatch: false }]
  return { matches: [], segments, isTruncated: false, isCapped: false }
}

export function runRegex(
  search: RegexSearch,
  subject: string,
  now: () => number = Date.now
): RegexOutcome {
  const text = subject.slice(0, REGEX_LIMITS.maxSubject)
  if (search.pattern === '') return noMatches(text)
  try {
    return walk(search, text, now)
  } catch (fault) {
    return { ...noMatches(text), error: faultMessage(fault) }
  }
}
