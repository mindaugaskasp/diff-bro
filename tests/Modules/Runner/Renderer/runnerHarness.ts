import { type Pinia, createPinia } from 'pinia'
import type { RunnerClient } from '../../../../src/Modules/Runner/Contract/RunnerClient'
import type { RunnerStatus } from '../../../../src/Modules/Runner/Domain/Program/RunnerStatus'
import { createRunnerStore } from '../../../../src/Modules/Runner/Renderer/createRunnerStore'
import type { OutputReport } from '../../../../src/Modules/Runner/Renderer/RunReports'
import type { RunnerStore } from '../../../../src/Modules/Runner/Renderer/RunnerStore'
import type { LanguageStatus } from '../../../../src/Modules/Runner/Domain/Program/LanguageStatus'
import type { ExitReport } from '../../../../src/Modules/Runner/Renderer/ExitReport'

export const OFF: LanguageStatus = {
  isEnabled: false,
  path: null,
  version: null,
  stopAfterMinutes: 2,
  candidates: []
}

export const PYTHON_ON: LanguageStatus = {
  isEnabled: true,
  path: '/usr/bin/python3',
  version: '3.12.1',
  stopAfterMinutes: 2,
  candidates: [{ path: '/usr/bin/python3', version: '3.12.1' }]
}

export const STATUS: RunnerStatus = { python: PYTHON_ON, php: OFF, curl: OFF }

type ChoiceReply = Awaited<ReturnType<RunnerClient['enableLanguage']>>
type StartReply = Awaited<ReturnType<RunnerClient['startRun']>>

const STARTED: StartReply = {
  ok: true,
  value: { kind: 'started', runId: 'run-1', version: '3.12.1', stopAfterMinutes: 2 }
}

export interface Harness {
  readonly store: RunnerStore
  readonly pinia: Pinia
  // Each request the window made of main, by its method name and fields.
  readonly asked: unknown[][]
  readonly output: (report: OutputReport) => void
  readonly exit: (report: ExitReport) => void
}

function recorder(
  asked: unknown[][],
  name: string,
  answer: ChoiceReply
): (request: object) => Promise<ChoiceReply> {
  return (request: object): Promise<ChoiceReply> => {
    const given: unknown[] = Object.values(request)
    asked.push([name, ...given])
    return Promise.resolve(answer)
  }
}

function defaultClient(asked: unknown[][]): RunnerClient {
  const changed: ChoiceReply = { ok: true, value: { kind: 'changed', status: STATUS } }
  return {
    runnerStatus: () => Promise.resolve({ ok: true, value: STATUS }),
    enableLanguage: recorder(asked, 'enableLanguage', changed),
    browseProgram: recorder(asked, 'browseProgram', changed),
    chooseProgram: recorder(asked, 'chooseProgram', changed),
    useProgramPath: recorder(asked, 'useProgramPath', changed),
    findPrograms: recorder(asked, 'findPrograms', changed),
    disableLanguage: recorder(asked, 'disableLanguage', changed),
    setStopAfter: recorder(asked, 'setStopAfter', changed),
    startRun: (request): Promise<StartReply> => {
      asked.push(['startRun', request.language, request.code, request.snippetId])
      return Promise.resolve(STARTED)
    },
    stopRun: ({ runId }): ReturnType<RunnerClient['stopRun']> => {
      asked.push(['stopRun', runId])
      return Promise.resolve({ ok: true, value: null })
    }
  }
}

// A runner store over a client that records what it was asked, with main's
// reports raised by hand.
export function runnerHarness(changes: Partial<RunnerClient> = {}): Harness {
  const asked: unknown[][] = []
  const outputListeners: ((report: OutputReport) => void)[] = []
  const exitListeners: ((report: ExitReport) => void)[] = []
  const pinia = createPinia()
  const store = createRunnerStore({
    client: { ...defaultClient(asked), ...changes },
    reports: {
      onOutput: (listener): void => {
        outputListeners.push(listener)
      },
      onExit: (listener): void => {
        exitListeners.push(listener)
      }
    }
  })(pinia)
  return {
    store,
    pinia,
    asked,
    output: (report): void => {
      for (const listener of outputListeners) listener(report)
    },
    exit: (report): void => {
      for (const listener of exitListeners) listener(report)
    }
  }
}
