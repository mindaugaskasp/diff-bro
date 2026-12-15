// What main sends the window while a run goes on. Each names its tab and run,
// so a report from a run that was replaced is dropped.
export interface OutputReport {
  readonly key: string
  readonly runId: string
  readonly stream: string
  readonly text: string
}

export interface ExitReport {
  readonly key: string
  readonly runId: string
  readonly reason: string
  readonly code?: number | null
  readonly ms?: number
}

export interface RunReports {
  readonly onOutput: (listener: (report: OutputReport) => void) => void
  readonly onExit: (listener: (report: ExitReport) => void) => void
}
