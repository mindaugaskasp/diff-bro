// What a hand-off came to. A path rides along once a file exists: a caller that
// cannot tell "nothing happened" from "a sealed file is on your disk" orphans it.
export type Handoff =
  | {
      readonly kind: 'opened'
      readonly path: string
      readonly name: string
      readonly isCopied: boolean
      // The labels of who it was addressed to.
      readonly to: string
    }
  | { readonly kind: 'cancelled'; readonly path?: string | undefined }

export interface HandoffRefusal {
  readonly code: string
  readonly path?: string | undefined
  readonly name?: string | undefined
  readonly isCopied?: boolean | undefined
  readonly who?: string[] | undefined
}
