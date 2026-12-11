import type { Program } from './Program'
import type { LanguageStatus } from './RunnerStatus'

export interface FoundProgram extends Program {
  // The row main knows it by. The window names a program no other way.
  readonly index: number
  readonly isCurrent: boolean
}

export function foundPrograms(status: LanguageStatus | null): FoundProgram[] {
  return (status?.candidates ?? []).map((candidate, index) => ({
    index,
    path: candidate.path,
    version: candidate.version,
    isCurrent: candidate.path === status?.path
  }))
}
