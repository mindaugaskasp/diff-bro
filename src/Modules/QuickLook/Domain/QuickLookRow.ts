// One row of the launcher's list: a snippet, a tool, the header the
// tools fold under, the label over a group, or the row that creates.
export interface QuickLookRow {
  readonly kind: 'snippet' | 'command' | 'tools' | 'label' | 'create'
  readonly id: string
  readonly name?: string
  // A header or a label is named by a key of the catalogue.
  readonly nameKey?: string
  readonly tags?: readonly string[]
  readonly isSecret?: boolean
  readonly color?: string | null
  readonly isFavorite?: boolean
  // The language as it is stored, which an edit saves back.
  readonly language?: string | undefined
  // The language as it shows; blank for plain text.
  readonly lang?: string
  // One of the tools last used, listed above the rest.
  readonly isRecent?: boolean
  readonly count?: number
  readonly icon?: string
  readonly panel?: string
  readonly action?: string
}
