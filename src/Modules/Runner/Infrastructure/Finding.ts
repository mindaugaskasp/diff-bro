import type { Language } from '../Domain/Language/Language'
import type { Files } from './Files'
import type { Machine } from './Machine'

export interface Finding {
  // Asked each time: the environment and the home folder can change.
  readonly machine: () => Omit<Machine, 'language'>
  readonly files: Files
  readonly versionOf: (exe: string, language: Language) => Promise<string | null>
}
