import type { Language } from '../Language/Language'
import type { Program } from './Program'
import type { RunnerSettings } from '../Setting/RunnerSettings'
import type { RunnerStatus } from './RunnerStatus'

export type Found = Readonly<Partial<Record<Language, readonly Program[]>>>

// What the window may see: never whether the warning was answered.
export function statusOf(settings: RunnerSettings, found: Found): RunnerStatus {
  const { php, python, curl } = settings.languages
  return {
    php: { ...php, candidates: found.php ?? [] },
    python: { ...python, candidates: found.python ?? [] },
    curl: { ...curl, candidates: found.curl ?? [] }
  }
}
