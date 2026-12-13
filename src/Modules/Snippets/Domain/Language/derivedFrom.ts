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

// The two fields derived from a snippet's text, which is in hand only while
// it is open. An auto snippet is detected again and not merely filled in:
// one saved before the detector could read its language kept that verdict
// until somebody edited it. Both fields answer one question, so a detection
// that moves one moves the other.
export function derivedFrom(
  ...[entry, content, detect]: [Deriving, string, (content: string) => string]
): Derived {
  const isAsked = isDetectionAsked(entry) || entry.detected === undefined
  const detected = isAsked ? detect(content) : (entry.detected ?? '')
  const kept = detected === entry.detected ? entry.vars : undefined
  return {
    detected,
    vars: kept ?? promptVars(effectiveLanguage(entry.language, detected), content)
  }
}
