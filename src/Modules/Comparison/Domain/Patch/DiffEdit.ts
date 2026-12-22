import type { DiffSign } from './DiffSign'

export interface DiffEdit {
  readonly sign: DiffSign
  readonly text: string
}
