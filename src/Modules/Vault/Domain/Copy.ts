export interface Copy {
  readonly from: string
  readonly to: string
  // A file already at the destination that is renamed aside first.
  readonly displace: string | null
}
