// Advisory: a leaked old key can sign one, so it lowers the trust check, never replaces it.
export interface Rotation {
  readonly format: string
  readonly from: string
  readonly to: string
  readonly at: number
  readonly byPrevious: string
  readonly bySelf: string
}
