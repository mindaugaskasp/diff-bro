import { invocationFor } from './invocationFor'
import type { Language } from '../Language/Language'
import type { RunnerSettings } from '../Setting/RunnerSettings'

export type RunRefusal = 'not-enabled' | 'secret' | 'bad-command'

export interface RunAsked {
  readonly language: Language
  readonly code: string
  readonly settings: RunnerSettings
  // A secret's promise is that its contents land nowhere readable; a script can print them.
  readonly isSecret: boolean
}

// Why a run may not start, or null when it may.
export function runRefusal({ language, code, settings, isSecret }: RunAsked): RunRefusal | null {
  if (!settings.languages[language].isEnabled) return 'not-enabled'
  if (isSecret) return 'secret'
  return 'error' in invocationFor(language, code) ? 'bad-command' : null
}
