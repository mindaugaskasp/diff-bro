import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import type { Language } from '../Language/Language'
import type { RunnerSettings } from '../Setting/RunnerSettings'
import type { Invocation } from './Invocation'
import { invocationFor } from './invocationFor'

export type RunRefusal = 'not-enabled' | 'secret' | 'bad-command'

export interface RunAsked {
  readonly language: Language
  readonly code: string
  readonly settings: RunnerSettings
  // A secret's promise is that its contents land nowhere readable; a script can print them.
  readonly isSecret: boolean
}

export interface RunPlan {
  readonly exe: string
  readonly invocation: Invocation
}

// The program and argv a run starts with, or why it may not start.
export function runPlan({
  language,
  code,
  settings,
  isSecret
}: RunAsked): Result<RunPlan, RunRefusal> {
  const { isEnabled, path } = settings.languages[language]
  if (!isEnabled || path === null) return err('not-enabled')
  if (isSecret) return err('secret')
  const invocation = invocationFor(language, code)
  return 'error' in invocation ? err('bad-command') : ok({ exe: path, invocation })
}
