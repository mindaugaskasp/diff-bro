import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { Language } from '../Domain/Language/Language'
import type { Program } from '../Domain/Program/Program'
import type { RunnerSettings } from '../Domain/Setting/RunnerSettings'
import type { RunnerStatus } from '../Domain/Program/RunnerStatus'
import { type Found, statusOf } from '../Domain/Program/statusOf'
import { versionIn } from '../Domain/Program/versionIn'
import { withLanguage } from '../Domain/Setting/withLanguage'
import type { Asking } from './Ports/Asking'
import type { ProgramRunner } from './Ports/ProgramRunner'
import type { PathRefusal, ProgramFinder } from './Ports/ProgramFinder'
import type { SettingsStore } from './Ports/SettingsStore'
import { programForEnable } from './programForEnable'

type ChoiceAnswer =
  | { readonly kind: 'canceled' }
  | {
      readonly kind: 'changed'
      readonly status: RunnerStatus
      readonly notice?: 'redetected' | undefined
      readonly problem?: 'none-found' | undefined
    }

type ChoiceError = PathRefusal | 'bad-request' | 'not-enabled' | 'not-that-language'

type Outcome = Result<ChoiceAnswer, ChoiceError>

export interface ChoicePorts {
  readonly runner: Pick<ProgramRunner, 'versionOutput'>
  readonly store: SettingsStore
  readonly finder: ProgramFinder
  readonly asking: Omit<Asking, 'isFirstRunConfirmed'>
}

interface StopAfter {
  readonly stopAfterMinutes: number
}

type TurnedOff = Readonly<Record<'isEnabled', false>>

const CANCELED: Outcome = ok({ kind: 'canceled' })

// Which program a language runs with. The window names a program only as a row
// of what main found, or as a typed path main checks and confirms.
export class ProgramChoiceService {
  private found: Found = {}

  public constructor(private readonly ports: ChoicePorts) {}

  public status(): RunnerStatus {
    return statusOf(this.ports.store.settings(), this.found)
  }

  // Nothing is looked for before the user agrees: every program found is run.
  public async enable(language: Language, caller: unknown): Promise<Outcome> {
    const { asking, store, finder } = this.ports
    if (!(await asking.isEnableConfirmed(caller, language))) return CANCELED
    const choice = await programForEnable({
      known: store.settings().languages[language].path,
      isProgram: (path) => finder.isProgram(path),
      detect: async () => this.detect(language),
      pick: async () => asking.pickedProgram(caller, language)
    })
    const adopted = await this.adopt(language, choice.path, true)
    if (!adopted.ok || adopted.value.kind !== 'changed') return adopted
    return ok({ ...adopted.value, notice: choice.notice })
  }

  public async browse(language: Language, caller: unknown): Promise<Outcome> {
    return this.adopt(language, await this.ports.asking.pickedProgram(caller, language))
  }

  public async choose(language: Language, index: number): Promise<Outcome> {
    const candidate = this.found[language]?.[index]
    return candidate ? this.adopt(language, candidate.path) : err('bad-request')
  }

  public async usePath(
    typed: { language: Language; path: string },
    caller: unknown
  ): Promise<Outcome> {
    const refusal = this.ports.finder.typedPathRefusal(typed.path)
    if (refusal !== null) return err(refusal)
    if (!(await this.ports.asking.isTypedPathConfirmed(caller, typed))) return CANCELED
    return this.adopt(typed.language, typed.path)
  }

  // Only once enabling was confirmed: every candidate found is run with --version.
  public async findAgain(language: Language): Promise<Outcome> {
    const settings = this.ports.store.settings()
    if (!settings.languages[language].isEnabled) return err('not-enabled')
    const programs = await this.detect(language)
    const problem = programs.length === 0 ? 'none-found' : undefined
    return ok({ kind: 'changed', status: this.status(), problem })
  }

  // How long a run may go on, or the language turned off. Turning it off keeps
  // its program, so turning it on again finds it.
  public change(language: Language, changes: StopAfter | TurnedOff): Outcome {
    return this.keepAndReport(withLanguage(this.ports.store.settings(), language, changes))
  }

  private async detect(language: Language): Promise<readonly Program[]> {
    const programs = await this.ports.finder.find(language)
    this.found = { ...this.found, [language]: programs }
    return programs
  }

  // Refuses a program that does not answer --version as this language. Only
  // enabling turns a language on.
  private async adopt(
    language: Language,
    path: string | null,
    isTurningOn = false
  ): Promise<Outcome> {
    if (path === null) return CANCELED
    const version = versionIn(language, (await this.ports.runner.versionOutput(path)) ?? '')
    if (version === null) return err('not-that-language')
    const turnedOn = isTurningOn ? { isEnabled: true } : {}
    return this.keepAndReport(
      withLanguage(this.ports.store.settings(), language, { ...turnedOn, path, version })
    )
  }

  private keepAndReport(settings: RunnerSettings): Outcome {
    this.ports.store.keep(settings)
    return ok({ kind: 'changed', status: this.status() })
  }
}
