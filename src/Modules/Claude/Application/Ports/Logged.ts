// One call Claude made: when, which tool, and the name of what it touched.
// Never what was read.
export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}
