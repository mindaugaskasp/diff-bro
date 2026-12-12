// What an acknowledgement is of: which kind of frame, which bytes, and the verdict.
export interface Acked {
  readonly kind: string
  readonly digest: string
  readonly isOk: boolean
  readonly reason?: string | undefined
}
