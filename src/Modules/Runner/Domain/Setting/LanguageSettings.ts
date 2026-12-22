export interface LanguageSettings {
  readonly isEnabled: boolean
  readonly path: string | null
  readonly version: string | null
  readonly stopAfterMinutes: number
}
