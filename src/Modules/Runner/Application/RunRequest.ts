import type { Language } from '../Domain/Language/Language'

export interface RunRequest {
  readonly key: string
  readonly language: Language
  readonly code: string
  readonly snippetId?: string | null | undefined
}
