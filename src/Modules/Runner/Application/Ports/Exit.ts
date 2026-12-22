export interface Exit {
  readonly reason: 'exit' | 'stopped' | 'timeout' | 'output-limit' | 'spawn-error'
  readonly code: number | null
  readonly signal: string | null
  readonly ms: number
}
