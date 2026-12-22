import type { LanguageSettings } from '../Setting/LanguageSettings'
import type { Program } from './Program'

export interface LanguageStatus extends LanguageSettings {
  // What main found. The window names one only by its row.
  readonly candidates: readonly Program[]
}
