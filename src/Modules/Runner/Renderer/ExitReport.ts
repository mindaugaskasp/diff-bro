export interface ExitReport {
  readonly key: string
  readonly runId: string
  readonly reason: string
  readonly code?: number | null
  readonly ms?: number
}
