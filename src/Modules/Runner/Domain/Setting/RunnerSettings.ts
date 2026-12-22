import type { Language } from '../Language/Language'
import type { LanguageSettings } from './LanguageSettings'

// Which interpreters the user enabled. Only main holds it.
export interface RunnerSettings {
  readonly languages: Readonly<Record<Language, LanguageSettings>>
  // Whether the first-run warning was answered. Never shown to the window.
  readonly isConfirmed: boolean
}
