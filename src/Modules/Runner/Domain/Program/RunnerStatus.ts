import type { Language } from '../Language/Language'
import type { Program } from './Program'
import type { LanguageSettings } from '../Setting/RunnerSettings'

export interface LanguageStatus extends LanguageSettings {
  // What main found. The window names one only by its row.
  readonly candidates: readonly Program[]
}

export type RunnerStatus = Readonly<Record<Language, LanguageStatus>>
