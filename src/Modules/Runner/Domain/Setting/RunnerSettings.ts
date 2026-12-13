import type { Language } from '../Language/Language'

export interface LanguageSettings {
  readonly isEnabled: boolean
  readonly path: string | null
  readonly version: string | null
  readonly stopAfterMinutes: number
}

// Which interpreters the user enabled. Only main holds it.
export interface RunnerSettings {
  readonly languages: Readonly<Record<Language, LanguageSettings>>
  // Whether the first-run warning was answered. Never shown to the window.
  readonly isConfirmed: boolean
}
