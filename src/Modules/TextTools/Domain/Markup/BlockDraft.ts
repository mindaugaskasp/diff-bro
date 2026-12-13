// What a serialiser accepts. A tree read from a DOM in the middle of an edit can
// be half-formed, so every field may be missing.
export interface InlineDraft {
  readonly type?: string
  readonly text?: string
  readonly inlines?: readonly InlineDraft[]
  readonly label?: string
  readonly href?: string
}

export type InlineDrafts = readonly InlineDraft[]

export interface EntryDraft {
  readonly depth?: number
  readonly inlines?: InlineDrafts
  readonly isTask?: boolean
  readonly isChecked?: boolean
}

export interface BlockDraft {
  readonly type?: string
  readonly level?: number
  readonly inlines?: InlineDrafts
  readonly lines?: readonly InlineDrafts[]
  readonly isOrdered?: boolean
  readonly items?: readonly EntryDraft[]
  readonly align?: readonly (string | null)[]
  readonly head?: readonly InlineDrafts[]
  readonly rows?: readonly (readonly InlineDrafts[])[]
  readonly children?: BlockDrafts
  readonly code?: string
}

export type BlockDrafts = readonly (BlockDraft | null)[] | null | undefined
