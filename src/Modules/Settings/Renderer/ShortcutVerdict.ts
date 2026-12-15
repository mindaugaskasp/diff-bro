// How an attempt at a new binding ended, as a key of the catalogue.
export interface ShortcutVerdict {
  readonly type: 'ok' | 'error'
  readonly textKey: string
}
