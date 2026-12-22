import type { DiffEdit } from './DiffEdit'
// One line of two aligned texts. Line numbers count from one; null where a
// side has no such line.
export interface DiffLine extends DiffEdit {
  readonly oldNo: number | null
  readonly newNo: number | null
}
