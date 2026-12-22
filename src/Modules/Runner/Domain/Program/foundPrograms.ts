import type { LanguageStatus } from './LanguageStatus'
import type { FoundProgram } from './FoundProgram'

export function foundPrograms(status: LanguageStatus | null): FoundProgram[] {
  return (status?.candidates ?? []).map((candidate, index) => ({
    index,
    path: candidate.path,
    version: candidate.version,
    isCurrent: candidate.path === status?.path
  }))
}
