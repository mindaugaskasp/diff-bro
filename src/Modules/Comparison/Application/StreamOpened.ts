export interface StreamOpened {
  readonly token: string
  readonly runs: Int32Array<ArrayBuffer>
  readonly additions: number
  readonly deletions: number
  readonly isApproximate: boolean
  readonly leftLines: number
  readonly rightLines: number
  readonly isTruncated: boolean
  readonly maxLines: number
}
