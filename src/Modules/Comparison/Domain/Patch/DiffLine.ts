export type DiffSign = ' ' | '+' | '-'

export interface DiffEdit {
  readonly sign: DiffSign
  readonly text: string
}

// One line of two aligned texts. Line numbers count from one; null where a
// side has no such line.
export interface DiffLine extends DiffEdit {
  readonly oldNo: number | null
  readonly newNo: number | null
}
