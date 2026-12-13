import type { StoreDefinition } from 'pinia'
import type { RunnerClient } from '../Contract/RunnerClient'
import type { Language } from '../Domain/Language/Language'
import type { RunnerStatus } from '../Domain/Program/RunnerStatus'
import type { RunState } from '../Domain/Report/RunState'
import type { ExitReport, OutputReport, RunReports } from './RunReports'

export interface RunnerStorePorts {
  readonly client: RunnerClient
  readonly reports: RunReports
}

export interface StartRequest {
  readonly language: Language
  readonly code: string
  readonly snippetId?: string | null
  readonly line?: number | null
  readonly firstLine?: number | null
  readonly lastLine?: number | null
}

export type ChoiceReply = Awaited<ReturnType<RunnerClient['enableLanguage']>>
export type StartReply = Awaited<ReturnType<RunnerClient['startRun']>>

export interface RunnerState {
  status: RunnerStatus | null
  // Why main turned the last change down, or what it noticed, per language.
  settingsMessage: { language: string; error: string | null; notice: string | null } | null
  // One per tab.
  runs: Record<string, RunState>
  isListening: boolean
}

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
