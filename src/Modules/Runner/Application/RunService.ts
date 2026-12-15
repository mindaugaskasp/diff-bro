import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { CURL_ERROR_KEYS } from '../Domain/Curl/curlErrorKeys'
import { invocationFor } from '../Domain/Invocation/invocationFor'
import type { Language } from '../Domain/Language/Language'
import { type RunPlan, type RunRefusal, runPlan } from '../Domain/Invocation/runPlan'
import type { Asking } from './Ports/Asking'
import type { Audience } from './Ports/Audience'
import type { SettingsStore } from './Ports/SettingsStore'
import type { RunRegistryService } from './RunRegistryService'

export interface RunRequest {
  readonly key: string
  readonly language: Language
  readonly code: string
  readonly snippetId?: string | null | undefined
}

export type RunAnswer =
  | { readonly kind: 'canceled' }
  | {
      readonly kind: 'started'
      readonly runId: string
      readonly version: string | null
      readonly stopAfterMinutes: number
    }

export interface StartRefusal {
  readonly code: RunRefusal
  // Why a curl snippet is not one curl command, in words.
  readonly message?: string
}

export interface RunPorts {
  readonly store: SettingsStore
  readonly asking: Pick<Asking, 'isFirstRunConfirmed'>
  readonly isSecretSnippet: (snippetId: string) => boolean
  readonly audienceOf: (caller: unknown) => Audience
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
}

const MINUTE_MS = 60_000

// Runs a snippet with the program main holds for its language.
export class RunService {
  private readonly watched = new Set<number>()

  public constructor(
    private readonly ports: RunPorts,
    private readonly runs: RunRegistryService
  ) {}

  public async start(
    request: RunRequest,
    caller: unknown
  ): Promise<Result<RunAnswer, StartRefusal>> {
    const plan = this.planFor(request)
    if (!plan.ok) return err(this.refusalOf(plan.error, request))
    if (!(await this.isFirstRunConfirmed(caller))) return ok({ kind: 'canceled' })
    // Asked again after the dialog: the language may have been turned off meanwhile.
    const later = this.planFor(request)
    return later.ok
      ? ok(this.begin(request, later.value, this.ports.audienceOf(caller)))
      : err({ code: later.error })
  }

  public stop(runId: string, caller: unknown): void {
    this.runs.stopIfOwner(runId, this.ports.audienceOf(caller).id)
  }

  public stopAll(): void {
    this.runs.stopAll()
  }

  private planFor({ language, code, snippetId }: RunRequest): Result<RunPlan, RunRefusal> {
    const isSecret =
      typeof snippetId === 'string' && snippetId !== '' && this.ports.isSecretSnippet(snippetId)
    return runPlan({ language, code, isSecret, settings: this.ports.store.settings() })
  }

  private refusalOf(code: RunRefusal, { language, code: snippet }: RunRequest): StartRefusal {
    const invocation = invocationFor(language, snippet)
    if (code !== 'bad-command' || !('error' in invocation)) return { code }
    const message = this.ports.translate(CURL_ERROR_KEYS[invocation.error], {
      char: invocation.char ?? ''
    })
    return { code, message }
  }

  // Once ever, and remembered only when the user went on.
  private async isFirstRunConfirmed(caller: unknown): Promise<boolean> {
    const { store, asking } = this.ports
    if (store.settings().isConfirmed) return true
    if (!(await asking.isFirstRunConfirmed(caller))) return false
    store.keep({ ...store.settings(), isConfirmed: true })
    return true
  }

  private begin({ key, language }: RunRequest, plan: RunPlan, audience: Audience): RunAnswer {
    const kept = this.ports.store.settings().languages[language]
    const report = (name: 'run:output' | 'run:exit', said: object): void => {
      if (!audience.isGone()) audience.send(name, { key, runId, ...said })
    }
    this.stopWhenGone(audience)
    const runId = this.runs.begin({
      owner: audience.id,
      key,
      exe: plan.exe,
      args: plan.invocation.args,
      stdin: plan.invocation.stdin,
      timeoutMs: kept.stopAfterMinutes * MINUTE_MS,
      onOutput: (chunk) => {
        report('run:output', chunk)
      },
      onExit: (exit) => {
        report('run:exit', exit)
      }
    })
    return {
      kind: 'started',
      runId,
      version: kept.version,
      stopAfterMinutes: kept.stopAfterMinutes
    }
  }

  private stopWhenGone(audience: Audience): void {
    if (this.watched.has(audience.id)) return
    this.watched.add(audience.id)
    audience.onGone(() => {
      this.watched.delete(audience.id)
      this.runs.stopOwnedBy(audience.id)
    })
  }
}
