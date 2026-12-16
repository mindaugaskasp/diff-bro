import type { Language } from '../../Domain/Language/Language'
import type { Program } from '../../Domain/Program/Program'

export type PathRefusal = 'not-absolute' | 'not-a-program'

export interface ProgramFinder {
  // Every program found is run with --version, in PATH order.
  find(language: Language): Promise<Program[]>
  isProgram(path: string): boolean
  // Why a typed path is not adopted, or null when it may be.
  typedPathRefusal(path: string): PathRefusal | null
}
