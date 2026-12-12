import type { Stages } from './Stages'

// A row opened in the view: its working copy, where it sits, and its sides
// when git can give them.
export type Opened = {
  readonly fileName: string
  readonly content: string
  readonly position: number
  readonly total: number
} & Partial<Stages>
