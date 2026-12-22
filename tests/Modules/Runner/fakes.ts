import type { Asking } from '../../../src/Modules/Runner/Application/Ports/Asking'
import type { Audience } from '../../../src/Modules/Runner/Application/Ports/Audience'
import type { ProgramFinder } from '../../../src/Modules/Runner/Application/Ports/ProgramFinder'
import type { ProgramRunner } from '../../../src/Modules/Runner/Application/Ports/ProgramRunner'
import type { SettingsStore } from '../../../src/Modules/Runner/Application/Ports/SettingsStore'
import type { RunnerSettings } from '../../../src/Modules/Runner/Domain/Setting/RunnerSettings'
import { settingsFrom } from '../../../src/Modules/Runner/Domain/Setting/settingsFrom'
import { typedPathRefusal } from '../../../src/Modules/Runner/Infrastructure/typedPathRefusal'
import type { Spawning } from '../../../src/Modules/Runner/Application/Ports/Spawning'

export interface Fakes {
  readonly store: SettingsStore & { held: RunnerSettings }
  readonly runner: ProgramRunner & {
    started: Spawning[]
    stops: number
    versions: Record<string, string>
  }
  readonly asking: Asking & { answers: boolean[]; picks: (string | null)[]; asked: string[] }
  readonly finder: ProgramFinder & { programs: { path: string; version: string }[] }
}

// Ports that remember what was asked of them and answer as a test sets them.
export function fakes(runners: unknown = null): Fakes {
  const store: Fakes['store'] = {
    held: settingsFrom(runners),
    settings: () => store.held,
    keep: (settings): void => {
      store.held = settings
    }
  }
  const runner: Fakes['runner'] = {
    started: [],
    stops: 0,
    versions: {},
    start: (spawning) => {
      runner.started.push(spawning)
      return {
        stop: (): void => {
          runner.stops += 1
        }
      }
    },
    versionOutput: (exe) => Promise.resolve(runner.versions[exe] ?? null)
  }
  const isConfirmed = (question: string): Promise<boolean> => {
    asking.asked.push(question)
    return Promise.resolve(asking.answers.shift() === true)
  }
  const asking: Fakes['asking'] = {
    answers: [],
    picks: [],
    asked: [],
    isFirstRunConfirmed: () => isConfirmed('first-run'),
    isEnableConfirmed: (_caller, language) => isConfirmed(`enable ${language}`),
    isTypedPathConfirmed: (_caller, { path }) => isConfirmed(`use ${path}`),
    pickedProgram: () => Promise.resolve(asking.picks.shift() ?? null)
  }
  const finder: Fakes['finder'] = {
    programs: [],
    find: () => Promise.resolve(finder.programs),
    isProgram: (path) => finder.programs.some((program) => program.path === path),
    typedPathRefusal: (path) =>
      typedPathRefusal(path, {
        platform: 'linux',
        isProgram: (candidate) => finder.isProgram(candidate),
        isTrap: () => false
      })
  }
  return { store, runner, asking, finder }
}

export interface Seat extends Audience {
  readonly reports: unknown[]
  readonly leave: () => void
  isAway: boolean
}

// A window, by the id a caller carries.
export function seat(id: number): Seat {
  const leavers: (() => void)[] = []
  const audience: Seat = {
    id,
    reports: [],
    isAway: false,
    isGone: () => audience.isAway,
    send: (name, report): void => {
      audience.reports.push({ name, ...report })
    },
    onGone: (listener): void => {
      leavers.push(listener)
    },
    leave: (): void => {
      audience.isAway = true
      for (const leaver of leavers) leaver()
    }
  }
  return audience
}
