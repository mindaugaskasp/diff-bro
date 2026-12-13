import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { CURL_ERROR_KEYS } from '../Domain/Curl/curlErrorKeys'
import { invocationFor } from '../Domain/Invocation/invocationFor'
import type { Language } from '../Domain/Language/Language'
import { type RunRefusal, runRefusal } from '../Domain/Invocation/runRefusal'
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
    const refusal = this.refusalFor(request)
    if (refusal !== null) return err(this.refusalOf(refusal, request))
    if (!(await this.isFirstRunConfirmed(caller))) return ok({ kind: 'canceled' })
    // Asked again after the dialog: the language may have been turned off meanwhile.
    const later = this.refusalFor(request)
    return later === null
      ? ok(this.begin(request, this.ports.audienceOf(caller)))
      : err({ code: later })
  }

  public stop(runId: string, caller: unknown): void {
    this.runs.stopIfOwner(runId, this.ports.audienceOf(caller).id)
  }

  public stopAll(): void {
    this.runs.stopAll()
  }

  private refusalFor({ language, code, snippetId }: RunRequest): RunRefusal | null {
    const isSecret = Boolean(snippetId) && this.ports.isSecretSnippet(snippetId ?? '')
    return runRefusal({ language, code, isSecret, settings: this.ports.store.settings() })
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

  private begin({ key, language, code }: RunRequest, audience: Audience): RunAnswer {
    const kept = this.ports.store.settings().languages[language]
    const invocation = invocationFor(language, code)
    const report = (name: 'run:output' | 'run:exit', said: object): void => {
      if (!audience.isGone()) audience.send(name, { key, runId, ...said })
    }
    this.stopWhenGone(audience)
    const runId = this.runs.begin({
      owner: audience.id,
      key,
      exe: kept.path ?? '',
      args: 'error' in invocation ? [] : invocation.args,
      stdin: 'error' in invocation ? '' : invocation.stdin,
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
