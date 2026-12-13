import type { Language } from '../Domain/Language/Language'

// Where a program is looked for.
export interface Machine {
  readonly language: Language
  readonly platform: string
  readonly env: Readonly<Record<string, string | undefined>>
  readonly home: string
}
