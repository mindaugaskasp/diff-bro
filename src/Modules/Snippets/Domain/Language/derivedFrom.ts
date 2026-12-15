import { effectiveLanguage } from './effectiveLanguage'
import { promptVars } from '../Template/promptVars'

interface Deriving {
  readonly language?: string
  readonly detected?: string
  readonly vars?: string[]
}

export interface Derived {
  readonly detected: string
  readonly vars: string[]
}

const isDetectionAsked = (entry: Deriving): boolean =>
  entry.language === undefined || entry.language === '' || entry.language === 'auto'

// Re-detected, not just filled in: an early save kept a stale language until edited.
export function derivedFrom(
  ...[entry, content, detect]: [Deriving, string, (content: string) => string]
): Derived {
  const detected =
    entry.detected === undefined || isDetectionAsked(entry) ? detect(content) : entry.detected
  const kept = detected === entry.detected ? entry.vars : undefined
  return {
    detected,
    vars: kept ?? promptVars(effectiveLanguage(entry.language, detected), content)
  }
}
