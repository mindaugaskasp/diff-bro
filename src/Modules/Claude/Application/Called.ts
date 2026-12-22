import type { ToolAnswer } from './ToolAnswer'

export interface Called {
  readonly answer: ToolAnswer
  readonly touched: string | null
}
