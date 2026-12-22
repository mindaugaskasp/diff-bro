import type { Program } from './Program'

export interface FoundProgram extends Program {
  // The row main knows it by. The window names a program no other way.
  readonly index: number
  readonly isCurrent: boolean
}
