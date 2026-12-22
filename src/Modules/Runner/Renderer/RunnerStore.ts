import type { StoreDefinition } from 'pinia'
import type { RunnerClient } from '../Contract/RunnerClient'
import type { Language } from '../Domain/Language/Language'
import type { RunState } from '../Domain/Report/RunState'
import type { OutputReport } from './RunReports'
import type { ExitReport } from './ExitReport'
import type { RunnerState } from './RunnerState'
import type { StartRequest } from './StartRequest'

export type ChoiceReply = Awaited<ReturnType<RunnerClient['enableLanguage']>>
export type StartReply = Awaited<ReturnType<RunnerClient['startRun']>>

export interface SettingsActions {
  load: () => Promise<void>
  enable: (language: Language) => Promise<void>
  browse: (language: Language) => Promise<void>
  choose: (language: Language, index: number) => Promise<void>
  usePath: (language: Language, path: string) => Promise<void>
  findAgain: (language: Language) => Promise<void>
  disable: (language: Language) => Promise<void>
  setStopAfter: (language: Language, minutes: number) => Promise<void>
  applyReply: (language: Language, reply: ChoiceReply) => void
  errorFor: (language: string) => string | null
  noticeFor: (language: string) => string | null
  isEnabled: (language: string) => boolean
}

export interface RunActions {
  listen: () => void
  start: (key: string, request: StartRequest) => Promise<void>
  bindStartReply: (key: string, pending: RunState, reply: StartReply) => void
  endUnstarted: (key: string, pending: RunState, reply: StartReply) => void
  // Forgets a tab's run without stopping it.
  drop: (key: string) => void
  appendOutput: (report: OutputReport) => void
  markExited: (report: ExitReport) => void
  stop: (key: string) => void
  clear: (key: string) => void
  close: (key: string) => void
  runFor: (key: string) => RunState | null
  outputText: (key: string) => string
}

type RunnerActions = SettingsActions & RunActions
export type Self = RunnerState & RunnerActions

type NoGetters = Record<string, never>

export type RunnerStoreDefinition = StoreDefinition<'runner', RunnerState, NoGetters, RunnerActions>
export type RunnerStore = ReturnType<RunnerStoreDefinition>
