import type { Language } from '../Domain/Language/Language'

export interface StartRequest {
  readonly language: Language
  readonly code: string
  readonly snippetId?: string | null
  readonly line?: number | null
  readonly firstLine?: number | null
  readonly lastLine?: number | null
}
