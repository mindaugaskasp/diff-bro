import type { Language } from '../Language/Language'

// One tab's run, from Run until its pane is closed.
export interface RunState {
  // Null until main has answered.
  runId: string | null
  state: 'running' | 'finished' | 'failed' | 'stopped'
  readonly language: Language
  blocks: { stream: string; text: string }[]
  version: string | null
  // How long main lets it go on; zero is no limit.
  stopAfterMinutes: number | null
  // The gutter line pressed, and the lines that ran; null for the whole snippet.
  readonly line: number | null
  readonly firstLine: number | null
  readonly lastLine: number | null
  // Stop came before main had answered.
  hasStopAsked?: boolean
  reason?: string
  code?: number | null
  ms?: number
}
