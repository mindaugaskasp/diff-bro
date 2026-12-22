export interface QuickLookRow {
  readonly kind:
    'snippet' | 'command' | 'tools' | 'library' | 'label' | 'notice' | 'more' | 'create'
  readonly id: string
  readonly name?: string
  readonly nameKey?: string
  readonly tags?: readonly string[]
  readonly aliases?: readonly string[]
  readonly isSecret?: boolean
  readonly color?: string | null
  readonly isFavorite?: boolean
  // The language as it is stored, which an edit saves back.
  readonly language?: string | undefined
  // The language as it shows; blank for plain text.
  readonly lang?: string
  readonly updatedAt?: number
  // One of the tools last used, listed above the rest.
  readonly isRecent?: boolean
  readonly isFolded?: boolean
  readonly count?: number
  readonly icon?: string
  readonly hue?: string
  readonly groupKey?: string
  readonly panel?: string
  readonly action?: string
}
